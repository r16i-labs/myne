'use client'

import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react'
import posthog from 'posthog-js'
import {
  saveHandle, loadHandle, removeHandle, verifyPermission, isFSAccessSupported,
  saveClaudeExtras, loadClaudeExtras, removeSessionCache, type StoredProfile,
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
  loadAllCodexData, loadCodexSessionDetail, buildCodexCommandsFull, buildCodexData,
  type CodexLoadedData,
} from '@/lib/browser/parse-codex'
import type {
  SessionMeta, OverviewData, AnalyticsData, ToolsData, ShellCommandsData, SessionDetail,
  CodexSession, CodexOverviewData, CodexAnalyticsData, CodexToolsData, CodexSessionDetail,
} from '@/lib/types'

// Automated sessions (scheduled, headless) hidden from a view by the
// "Include automations" toggle. Set only on views, and only when hiding.
export interface HiddenAutomations {
  runs: number
  tokens: number
}

/** Finds a session, or a subagent nested under one. */
function findSession(data: ClaudeData | null, id: string): SessionMeta | undefined {
  for (const s of data?.sessions ?? []) {
    const match = s.id === id ? s : s.subagents?.find(x => x.id === id)
    if (match) return match
  }
}

const isAutomation = (s: { origin: string }) => s.origin !== 'interactive'

// ── Claude slice ───────────────────────────────────────────────────────────────

export interface ClaudeData {
  sessions: SessionMeta[]
  overview: OverviewData
  analytics: AnalyticsData
  tools: ToolsData
  commands: ShellCommandsData | null  // null = not yet loaded (lazy)
  hiddenAutomations?: HiddenAutomations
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

// One extra Claude folder (a second subscription, e.g. ~/.claude-work). Mirrors
// the primary slice but the handle is always present (an extra can't exist
// unconnected), plus an id/name so it can be filtered and removed.
export interface ClaudeProfile {
  id: string
  name: string
  handle: FileSystemDirectoryHandle
  data: ClaudeData | null
  loading: boolean
  error: string | null
  lastUpdated: Date | null
}

// A selectable source in the Claude view's filter dropdown.
export interface ClaudeSource {
  id: string          // 'default' for ~/.claude, else the profile id
  name: string
  count: number | null // session count; null while loading
  removable: boolean
}

// ~/.claude → Default; ~/.claude-work → Work; ~/.claude_personal → Personal.
function deriveProfileName(dirName?: string): string {
  const base = (dirName ?? '').replace(/^\./, '')
  if (!base || base === 'claude') return 'Default'
  const rest = base.replace(/^claude[-_]?/, '')
  if (!rest) return 'Default'
  return rest.charAt(0).toUpperCase() + rest.slice(1)
}

// ── Codex slice ────────────────────────────────────────────────────────────────

export interface CodexData {
  sessions: CodexSession[]
  overview: CodexOverviewData
  analytics: CodexAnalyticsData
  tools: CodexToolsData
  commands: ShellCommandsData | null  // null = not yet loaded (lazy)
  hiddenAutomations?: HiddenAutomations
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

  // Extra Claude folders (additional subscriptions). Primary stays in `claude`.
  claudeExtra: ClaudeProfile[]
  addClaudeFolder: () => Promise<void>
  removeClaudeProfile: (id: string) => void

  // Which source the merged Claude view is scoped to ('all' or a source id).
  claudeSources: ClaudeSource[]
  claudeFilter: string
  setClaudeFilter: (id: string) => void

  // Cowork connection slice (optional, additive)
  cowork: CoworkState
  connectCowork: () => Promise<void>
  disconnectCowork: () => void
  refreshCowork: () => Promise<void>

  // Merged (and filtered) Code + Cowork view consumed by the /claude pages
  claudeView: ClaudeData | null

  // Whether automated sessions (scheduled tasks, headless runs) appear in the
  // Claude and Codex views. Off by default: the dashboards show your own work.
  includeAutomations: boolean
  setIncludeAutomations: (v: boolean) => void
  // Automation counts per agent, regardless of the toggle (for the sidebar)
  automationCounts: { claude: number; codex: number }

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
  const [claudeExtra, setClaudeExtra] = useState<ClaudeProfile[]>([])
  const [claudeFilter, setClaudeFilter] = useState<string>('all')
  const [includeAutomations, setIncludeAutomations] = useState(false)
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
        const extras = await loadClaudeExtras()
        for (const p of extras) {
          const ok = await verifyPermission(p.handle)
          if (!ok) continue
          setClaudeExtra(list => [...list, { ...p, data: null, loading: true, error: null, lastUpdated: null }])
          parseClaudeExtra(p.id, p.handle)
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

  // Reads + aggregates one Claude folder. Active sessions live inside overview.
  async function loadClaudeFolder(handle: FileSystemDirectoryHandle, cacheId: string): Promise<ClaudeData> {
    const [sessions, active] = await Promise.all([
      getAllSessions(handle, cacheId),
      getActiveSessions(handle),
    ])
    return {
      sessions,
      overview: buildOverviewData(sessions, active),
      analytics: buildAnalyticsData(sessions),
      tools: buildToolsData(sessions),
      commands: null,
    }
  }

  // Parse an extra folder and fold the result into the claudeExtra list by id.
  async function parseClaudeExtra(id: string, handle: FileSystemDirectoryHandle) {
    setClaudeExtra(list => list.map(p => p.id === id ? { ...p, loading: true, error: null } : p))
    try {
      const data = await loadClaudeFolder(handle, id)
      setClaudeExtra(list => list.map(p => p.id === id
        ? { ...p, handle, data, loading: false, error: null, lastUpdated: new Date() }
        : p))
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setClaudeExtra(list => list.map(p => p.id === id ? { ...p, loading: false, error: msg } : p))
    }
  }

  async function parseClaude(
    handle: FileSystemDirectoryHandle,
    reason: 'connect' | 'refresh' | 'restore' = 'restore',
  ) {
    setClaude(s => ({ ...s, loading: true, error: null }))
    try {
      const data = await loadClaudeFolder(handle, 'default')
      const { sessions, overview } = data
      setClaude(s => ({
        ...s,
        handle,
        data,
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
    saveClaudeExtras([]).catch(() => {})
    removeSessionCache().catch(() => {})
    setClaude({ handle: null, data: null, loading: false, error: null, lastUpdated: null })
    setClaudeExtra([])
    setClaudeFilter('all')
  }, [])

  const refreshClaude = useCallback(async () => {
    if (claude.handle) await parseClaude(claude.handle, 'refresh')
    await Promise.all(claudeExtra.map(p => parseClaudeExtra(p.id, p.handle)))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claude.handle, claudeExtra])

  // Pick and add another Claude folder as a named, filterable profile.
  const addClaudeFolder = useCallback(async () => {
    if (!fsSupported) return
    try {
      const handle = await window.showDirectoryPicker({ id: 'claude-dir', mode: 'read' })
      const id = crypto.randomUUID()
      // Auto-name from the folder; disambiguate against existing names.
      const used = new Set([deriveProfileName(claude.handle?.name), ...claudeExtra.map(p => p.name)])
      let name = deriveProfileName(handle.name)
      for (let n = 2; used.has(name); n++) name = `${deriveProfileName(handle.name)} ${n}`
      const next = [...claudeExtra, { id, name, handle, data: null, loading: true, error: null, lastUpdated: null }]
      setClaudeExtra(next)
      saveClaudeExtras(next.map(({ id, name, handle }) => ({ id, name, handle }))).catch(() => {})
      await parseClaudeExtra(id, handle)
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        // Surface on the primary slice — the only error channel the layout reads.
        setClaude(s => ({ ...s, error: 'Could not open folder' }))
      }
    }
  }, [fsSupported, claude.handle, claudeExtra])

  const removeClaudeProfile = useCallback((id: string) => {
    removeSessionCache(id).catch(() => {})
    setClaudeExtra(list => {
      const next = list.filter(p => p.id !== id)
      saveClaudeExtras(next.map(({ id, name, handle }) => ({ id, name, handle }))).catch(() => {})
      return next
    })
    setClaudeFilter(f => (f === id ? 'all' : f))
  }, [])

  // Lazy-loads Bash command data for both Code and Cowork (merged in claudeView).
  const loadClaudeCommands = useCallback(async () => {
    if (claude.handle && !claude.data?.commands) {
      try {
        const commands = await buildCommandsDataFull(claude.handle)
        setClaude(s => s.data ? { ...s, data: { ...s.data, commands } } : s)
      } catch { /* ignore */ }
    }
    await Promise.all(claudeExtra.map(async p => {
      if (!p.data || p.data.commands) return
      try {
        const commands = await buildCommandsDataFull(p.handle)
        setClaudeExtra(list => list.map(x => x.id === p.id && x.data
          ? { ...x, data: { ...x.data, commands } } : x))
      } catch { /* ignore */ }
    }))
    if (cowork.handle && !cowork.data?.commands) {
      try {
        const commands = await buildCoworkCommandsFull(cowork.handle)
        setCowork(s => s.data ? { ...s, data: { ...s.data, commands } } : s)
      } catch { /* ignore */ }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claude.handle, claude.data?.commands, claudeExtra, cowork.handle, cowork.data?.commands])

  // Source-aware: dispatches to the Code, extra-folder, or Cowork loader by origin.
  const loadClaudeSessionDetail = useCallback(async (id: string): Promise<SessionDetail | null> => {
    const codeSession = findSession(claude.data, id)
    if (codeSession && claude.handle) return getSessionDetail(claude.handle, codeSession)
    for (const p of claudeExtra) {
      const s = findSession(p.data, id)
      if (s && p.handle) return getSessionDetail(p.handle, s)
    }
    const coworkSession = cowork.data?.sessions.find(s => s.id === id)
    if (coworkSession && cowork.handle) return getCoworkSessionDetail(cowork.handle, coworkSession)
    return null
  }, [claude.handle, claude.data, claudeExtra, cowork.handle, cowork.data])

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

  // The selectable sources shown in the filter (primary + extras). Cowork is a
  // separate axis (surface type) filtered on the sessions page, not here.
  const claudeSources = useMemo<ClaudeSource[]>(() => {
    const count = (d: ClaudeData) => includeAutomations ? d.sessions.length : d.sessions.filter(s => !isAutomation(s)).length
    const sources: ClaudeSource[] = []
    if (claude.handle) {
      sources.push({ id: 'default', name: deriveProfileName(claude.handle.name), count: claude.data ? count(claude.data) : null, removable: false })
    }
    for (const p of claudeExtra) {
      sources.push({ id: p.id, name: p.name, count: p.loading ? null : (p.data ? count(p.data) : 0), removable: true })
    }
    return sources
  }, [claude.handle, claude.data, claudeExtra, includeAutomations])

  const claudeView = useMemo<ClaudeData | null>(() => {
    // Pick which Claude folders contribute. Cowork only rides along in 'all'.
    const all = claudeFilter === 'all'
    const datas: ClaudeData[] = []
    if (all || claudeFilter === 'default') { if (claude.data) datas.push(claude.data) }
    for (const p of claudeExtra) {
      if ((all || claudeFilter === p.id) && p.data) datas.push(p.data)
    }
    const coworkData = all ? cowork.data : null
    if (!datas.length && !coworkData) return null

    const merged = [...datas.flatMap(d => d.sessions), ...(coworkData?.sessions ?? [])]
      .sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime())
    const hidden = includeAutomations ? [] : merged.filter(isAutomation)
    const sessions = includeAutomations ? merged : merged.filter(s => !isAutomation(s))
    const active = datas.flatMap(d => d.overview.activeSessions)
    // ponytail: commands are pre-aggregated per folder, so the toggle doesn't filter them
    const commands = [...datas.map(d => d.commands), coworkData?.commands]
      .reduce<ShellCommandsData | null>((acc, c) => mergeCommands(acc, c), null)
    return {
      sessions,
      overview: buildOverviewData(sessions, active),
      analytics: buildAnalyticsData(sessions),
      tools: buildToolsData(sessions),
      commands,
      hiddenAutomations: hidden.length ? {
        runs: hidden.length,
        tokens: hidden.reduce((t, s) => t + s.inputTokens + s.outputTokens + s.cacheCreationTokens + s.cacheReadTokens, 0),
      } : undefined,
    }
  }, [claude.data, claudeExtra, cowork.data, claudeFilter, includeAutomations])

  // Codex pages read `codex.data`; swap in a view filtered by the toggle.
  const codexView = useMemo<CodexData | null>(() => {
    if (!codex.data || !codex._loaded) return codex.data
    if (includeAutomations) return codex.data
    const { _threads, _mcpNames } = codex._loaded
    const hidden = codex.data.sessions.filter(isAutomation)
    if (!hidden.length) return codex.data
    const hiddenIds = new Set(hidden.map(s => s.id))
    return {
      ...buildCodexData(_threads.filter(t => !hiddenIds.has(t.id)), _mcpNames),
      commands: codex.data.commands,
      hiddenAutomations: { runs: hidden.length, tokens: hidden.reduce((t, s) => t + s.tokensUsed, 0) },
    }
  }, [codex.data, codex._loaded, includeAutomations])

  const automationCounts = useMemo(() => ({
    claude: [claude.data, ...claudeExtra.map(p => p.data), cowork.data]
      .reduce((n, d) => n + (d?.sessions.filter(isAutomation).length ?? 0), 0),
    codex: codex.data?.sessions.filter(isAutomation).length ?? 0,
  }), [claude.data, claudeExtra, cowork.data, codex.data])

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
      claudeExtra,
      addClaudeFolder,
      removeClaudeProfile,
      claudeSources,
      claudeFilter,
      setClaudeFilter,
      cowork,
      connectCowork,
      disconnectCowork,
      refreshCowork,
      claudeView,
      includeAutomations,
      setIncludeAutomations,
      automationCounts,
      codex: codexView === codex.data ? codex : { ...codex, data: codexView },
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
