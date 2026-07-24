'use client'

import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react'
import posthog from 'posthog-js'
import {
  saveHandle, loadHandle, removeHandle, verifyPermission, isFSAccessSupported,
} from '@/lib/browser/fs-access'
import {
  getAllSessions, getActiveSessions, getSessionDetail,
  buildOverviewData, buildAnalyticsData, buildToolsData,
  buildCommandsDataFull, mergeCommands,
} from '@/lib/browser/parse-claude'
import {
  getAllCoworkSessions, getCoworkSessionDetail, buildCoworkCommandsFull,
} from '@/lib/browser/parse-cowork'
import {
  loadAllCodexData, loadCodexSessionDetail, buildCodexCommandsFull,
  type CodexLoadedData,
} from '@/lib/browser/parse-codex'
import type {
  SessionMeta, OverviewData, AnalyticsData, ToolsData, ShellCommandsData, SessionDetail,
  CodexSession, CodexOverviewData, CodexAnalyticsData, CodexToolsData, CodexSessionDetail,
} from '@/lib/types'

// ── Claude slice ───────────────────────────────────────────────────────────────

export interface ClaudeData {
  sessions: SessionMeta[]
  overview: OverviewData
  analytics: AnalyticsData
  tools: ToolsData
  commands: ShellCommandsData | null  // null = not yet loaded (lazy)
}

interface ClaudeState {
  handle: FileSystemDirectoryHandle | null
  data: ClaudeData | null
  loading: boolean
  error: string | null
  lastUpdated: Date | null
}

// Cowork ("local agent mode") sessions are merged into the Claude view.
// The slice mirrors ClaudeState; its data uses the same ClaudeData shape.
type CoworkState = ClaudeState

// ── Codex slice ────────────────────────────────────────────────────────────────

export interface CodexData {
  sessions: CodexSession[]
  overview: CodexOverviewData
  analytics: CodexAnalyticsData
  tools: CodexToolsData
  commands: ShellCommandsData | null  // null = not yet loaded (lazy)
}

interface CodexState {
  handle: FileSystemDirectoryHandle | null
  data: CodexData | null
  loading: boolean
  error: string | null
  lastUpdated: Date | null
  /** Internal thread data needed for detail + commands */
  _loaded: CodexLoadedData | null
}

// ── Context shape ──────────────────────────────────────────────────────────────

interface DataContextValue {
  // Claude (Code) connection slice
  claude: ClaudeState
  connectClaude: () => Promise<void>
  disconnectClaude: () => void
  refreshClaude: () => Promise<void>
  loadClaudeCommands: () => Promise<void>
  loadClaudeSessionDetail: (id: string) => Promise<SessionDetail | null>

  // Cowork connection slice (optional, additive)
  cowork: CoworkState
  connectCowork: () => Promise<void>
  disconnectCowork: () => void
  refreshCowork: () => Promise<void>

  // Merged Code + Cowork view consumed by the /claude pages
  claudeView: ClaudeData | null

  // Codex
  codex: CodexState
  connectCodex: () => Promise<void>
  disconnectCodex: () => void
  refreshCodex: () => Promise<void>
  loadCodexCommands: () => Promise<void>
  loadCodexSessionDetail: (id: string) => Promise<CodexSessionDetail | null>

  // Meta
  fsSupported: boolean
}

const DataContext = createContext<DataContextValue | null>(null)

export function useData() {
  const ctx = useContext(DataContext)
  if (!ctx) throw new Error('useData must be used inside DataProvider')
  return ctx
}

// ── Provider ───────────────────────────────────────────────────────────────────

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [claude, setClaude] = useState<ClaudeState>({ handle: null, data: null, loading: false, error: null, lastUpdated: null })
  const [cowork, setCowork] = useState<CoworkState>({ handle: null, data: null, loading: false, error: null, lastUpdated: null })
  const [codex, setCodex] = useState<CodexState>({ handle: null, data: null, loading: false, error: null, lastUpdated: null, _loaded: null })
  // Start optimistic so SSR HTML and the first client render agree (avoids a
  // hydration mismatch); the real capability check runs after mount. In
  // unsupported browsers the gated effects no-op harmlessly on the first pass.
  const [fsSupported, setFsSupported] = useState(true)
  useEffect(() => {
    setFsSupported(isFSAccessSupported())
  }, [])

  // Restore handles from IndexedDB on mount
  useEffect(() => {
    if (!fsSupported) return
    ;(async () => {
      try {
        const ch = await loadHandle('claude')
        if (ch) {
          const ok = await verifyPermission(ch)
          if (ok) {
            setClaude(s => ({ ...s, handle: ch, loading: true }))
            parseClaude(ch, 'restore')
          }
        }
      } catch { /* ignore */ }

      try {
        const wh = await loadHandle('cowork')
        if (wh) {
          const ok = await verifyPermission(wh)
          if (ok) {
            setCowork(s => ({ ...s, handle: wh, loading: true }))
            parseCowork(wh, 'restore')
          }
        }
      } catch { /* ignore */ }

      try {
        const dh = await loadHandle('codex')
        if (dh) {
          const ok = await verifyPermission(dh)
          if (ok) {
            setCodex(s => ({ ...s, handle: dh, loading: true }))
            parseCodex(dh, 'restore')
          }
        }
      } catch { /* ignore */ }
    })()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── Claude helpers ─────────────────────────────────────────────────────────

  async function parseClaude(
    handle: FileSystemDirectoryHandle,
    reason: 'connect' | 'refresh' | 'restore' = 'restore',
  ) {
    setClaude(s => ({ ...s, loading: true, error: null }))
    try {
      const [sessions, active] = await Promise.all([
        getAllSessions(handle),
        getActiveSessions(handle),
      ])
      const overview = buildOverviewData(sessions, active)
      const analytics = buildAnalyticsData(sessions)
      const tools = buildToolsData(sessions)
      setClaude(s => ({
        ...s,
        handle,
        data: { sessions, overview, analytics, tools, commands: null },
        loading: false,
        error: null,
        lastUpdated: new Date(),
      }))
      try {
        posthog.capture('agent_loaded', {
          agent: 'claude',
          reason,
          session_count: sessions.length,
          project_count: overview.totalProjects,
          total_input_tokens: overview.totalInputTokens,
          total_output_tokens: overview.totalOutputTokens,
          tool_call_count: overview.totalToolCalls,
          active_session_count: overview.activeSessions.length,
          top_model: overview.modelBreakdown[0]?.model ?? null,
        })
      } catch { /* PostHog not ready — ignore */ }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setClaude(s => ({ ...s, loading: false, error: msg }))
    }
  }

  const connectClaude = useCallback(async () => {
    if (!fsSupported) return
    try {
      const handle = await window.showDirectoryPicker({ id: 'claude-dir', mode: 'read' })
      await saveHandle('claude', handle)
      setClaude(s => ({ ...s, handle, loading: true, error: null }))
      await parseClaude(handle, 'connect')
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setClaude(s => ({ ...s, error: 'Could not open folder' }))
      }
    }
  }, [fsSupported])

  const disconnectClaude = useCallback(() => {
    removeHandle('claude').catch(() => {})
    setClaude({ handle: null, data: null, loading: false, error: null, lastUpdated: null })
  }, [])

  const refreshClaude = useCallback(async () => {
    if (!claude.handle) return
    await parseClaude(claude.handle, 'refresh')
  }, [claude.handle])

  // Lazy-loads Bash command data for both Code and Cowork (merged in claudeView).
  const loadClaudeCommands = useCallback(async () => {
    if (claude.handle && !claude.data?.commands) {
      try {
        const commands = await buildCommandsDataFull(claude.handle)
        setClaude(s => s.data ? { ...s, data: { ...s.data, commands } } : s)
      } catch { /* ignore */ }
    }
    if (cowork.handle && !cowork.data?.commands) {
      try {
        const commands = await buildCoworkCommandsFull(cowork.handle)
        setCowork(s => s.data ? { ...s, data: { ...s.data, commands } } : s)
      } catch { /* ignore */ }
    }
  }, [claude.handle, claude.data?.commands, cowork.handle, cowork.data?.commands])

  // Source-aware: dispatches to the Code or Cowork loader based on the session's origin.
  const loadClaudeSessionDetail = useCallback(async (id: string): Promise<SessionDetail | null> => {
    const codeSession = claude.data?.sessions.find(s => s.id === id)
    if (codeSession && claude.handle) return getSessionDetail(claude.handle, codeSession)
    const coworkSession = cowork.data?.sessions.find(s => s.id === id)
    if (coworkSession && cowork.handle) return getCoworkSessionDetail(cowork.handle, coworkSession)
    return null
  }, [claude.handle, claude.data, cowork.handle, cowork.data])

  // ── Cowork helpers ─────────────────────────────────────────────────────────

  async function parseCowork(
    handle: FileSystemDirectoryHandle,
    reason: 'connect' | 'refresh' | 'restore' = 'restore',
  ) {
    setCowork(s => ({ ...s, loading: true, error: null }))
    try {
      const sessions = await getAllCoworkSessions(handle)
      const overview = buildOverviewData(sessions, [])
      const analytics = buildAnalyticsData(sessions)
      const tools = buildToolsData(sessions)
      setCowork(s => ({
        ...s,
        handle,
        data: { sessions, overview, analytics, tools, commands: null },
        loading: false,
        error: null,
        lastUpdated: new Date(),
      }))
      try {
        posthog.capture('agent_loaded', {
          agent: 'cowork',
          reason,
          session_count: sessions.length,
          project_count: overview.totalProjects,
          total_input_tokens: overview.totalInputTokens,
          total_output_tokens: overview.totalOutputTokens,
          tool_call_count: overview.totalToolCalls,
          top_model: overview.modelBreakdown[0]?.model ?? null,
        })
      } catch { /* PostHog not ready — ignore */ }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setCowork(s => ({ ...s, loading: false, error: msg }))
    }
  }

  const connectCowork = useCallback(async () => {
    if (!fsSupported) return
    try {
      const handle = await window.showDirectoryPicker({ id: 'cowork-dir', mode: 'read' })
      await saveHandle('cowork', handle)
      setCowork(s => ({ ...s, handle, loading: true, error: null }))
      await parseCowork(handle, 'connect')
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setCowork(s => ({ ...s, error: 'Could not open folder' }))
      }
    }
  }, [fsSupported])

  const disconnectCowork = useCallback(() => {
    removeHandle('cowork').catch(() => {})
    setCowork({ handle: null, data: null, loading: false, error: null, lastUpdated: null })
  }, [])

  const refreshCowork = useCallback(async () => {
    if (!cowork.handle) return
    await parseCowork(cowork.handle, 'refresh')
  }, [cowork.handle])

  // ── Merged Code + Cowork view ──────────────────────────────────────────────

  const claudeView = useMemo<ClaudeData | null>(() => {
    if (!claude.data && !cowork.data) return null
    const sessions = [...(claude.data?.sessions ?? []), ...(cowork.data?.sessions ?? [])]
      .sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime())
    const active = claude.data?.overview.activeSessions ?? []
    return {
      sessions,
      overview: buildOverviewData(sessions, active),
      analytics: buildAnalyticsData(sessions),
      tools: buildToolsData(sessions),
      commands: mergeCommands(claude.data?.commands, cowork.data?.commands),
    }
  }, [claude.data, cowork.data])

  // ── Codex helpers ──────────────────────────────────────────────────────────

  async function parseCodex(
    handle: FileSystemDirectoryHandle,
    reason: 'connect' | 'refresh' | 'restore' = 'restore',
  ) {
    setCodex(s => ({ ...s, loading: true, error: null }))
    try {
      const loaded = await loadAllCodexData(handle)
      setCodex(s => ({
        ...s,
        handle,
        data: {
          sessions: loaded.sessions,
          overview: loaded.overview,
          analytics: loaded.analytics,
          tools: loaded.tools,
          commands: null,
        },
        _loaded: loaded,
        loading: false,
        error: null,
        lastUpdated: new Date(),
      }))
      try {
        posthog.capture('agent_loaded', {
          agent: 'codex',
          reason,
          session_count: loaded.sessions.length,
          project_count: loaded.overview.totalProjects,
          total_tokens: loaded.overview.totalTokens,
          top_model: loaded.overview.modelBreakdown[0]?.model ?? null,
        })
      } catch { /* PostHog not ready — ignore */ }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setCodex(s => ({ ...s, loading: false, error: msg }))
    }
  }

  const connectCodex = useCallback(async () => {
    if (!fsSupported) return
    try {
      const handle = await window.showDirectoryPicker({ id: 'codex-dir', mode: 'read' })
      await saveHandle('codex', handle)
      setCodex(s => ({ ...s, handle, loading: true, error: null }))
      await parseCodex(handle, 'connect')
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setCodex(s => ({ ...s, error: 'Could not open folder' }))
      }
    }
  }, [fsSupported])

  const disconnectCodex = useCallback(() => {
    removeHandle('codex').catch(() => {})
    setCodex({ handle: null, data: null, loading: false, error: null, lastUpdated: null, _loaded: null })
  }, [])

  const refreshCodex = useCallback(async () => {
    if (!codex.handle) return
    await parseCodex(codex.handle, 'refresh')
  }, [codex.handle])

  const loadCodexCommands = useCallback(async () => {
    if (!codex.handle || !codex._loaded || codex.data?.commands) return
    try {
      const commands = await buildCodexCommandsFull(codex.handle, codex._loaded._threads)
      setCodex(s => s.data ? { ...s, data: { ...s.data, commands } } : s)
    } catch { /* ignore */ }
  }, [codex.handle, codex._loaded, codex.data?.commands])

  const loadCodexSessionDetail = useCallback(async (id: string): Promise<CodexSessionDetail | null> => {
    if (!codex.handle || !codex._loaded) return null
    const thread = codex._loaded._threads.find(t => t.id === id)
    if (!thread) return null
    return loadCodexSessionDetail_impl(codex.handle, thread)
  }, [codex.handle, codex._loaded])

  return (
    <DataContext.Provider value={{
      claude,
      connectClaude,
      disconnectClaude,
      refreshClaude,
      loadClaudeCommands,
      loadClaudeSessionDetail,
      cowork,
      connectCowork,
      disconnectCowork,
      refreshCowork,
      claudeView,
      codex,
      connectCodex,
      disconnectCodex,
      refreshCodex,
      loadCodexCommands,
      loadCodexSessionDetail,
      fsSupported,
    }}>
      {children}
    </DataContext.Provider>
  )
}

// Renamed to avoid clash with callback name
async function loadCodexSessionDetail_impl(
  handle: FileSystemDirectoryHandle,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  thread: any
): Promise<CodexSessionDetail | null> {
  return loadCodexSessionDetail(handle, thread)
}
