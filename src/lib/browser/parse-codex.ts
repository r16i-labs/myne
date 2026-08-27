/**
 * Browser-compatible Codex data parser.
 * Replaces src/lib/parse-codex.ts (node:sqlite/fs) with sql.js + File System Access API.
 */

import initSqlJs, { type Database } from 'sql.js'
import { normalizeCommand } from './cmd-patterns'
import { readBinaryFile, readTextFile, getSubDir, absToRelSegments } from './fs-access'
import type {
  CodexSession,
  CodexOverviewData,
  CodexAnalyticsData,
  CodexProjectStats,
  CodexDayStats,
  CodexSessionDetail,
  CodexConversationEntry,
  CodexToolsData,
  CodexToolStat,
  ShellCommandPattern,
  ShellCommandCategory,
  ShellCommandsData,
  SessionSearchResult,
} from '../types'
import { makeSnippet, buildQueryRegex } from './search'

// ── sql.js initialisation ──────────────────────────────────────────────────────

let _SQL: Awaited<ReturnType<typeof initSqlJs>> | null = null

async function getSql() {
  if (!_SQL) {
    _SQL = await initSqlJs({ locateFile: () => '/sql-wasm.wasm' })
  }
  return _SQL
}

async function openDb(codexHandle: FileSystemDirectoryHandle): Promise<Database | null> {
  const SQL = await getSql()
  const bytes = await readBinaryFile(codexHandle, 'state_5.sqlite')
  if (!bytes) return null
  return new SQL.Database(new Uint8Array(bytes))
}

// ── Generic query helpers ──────────────────────────────────────────────────────

function queryAll<T>(db: Database, sql: string, params: (string | number)[] = []): T[] {
  const results = db.exec(sql, params)
  if (!results[0]) return []
  const { columns, values } = results[0]
  return values.map(row => {
    const obj: Record<string, unknown> = {}
    columns.forEach((col, i) => { obj[col] = row[i] })
    return obj as T
  })
}

function queryOne<T>(db: Database, sql: string, params: (string | number)[] = []): T | null {
  return queryAll<T>(db, sql, params)[0] ?? null
}

// ── Types ──────────────────────────────────────────────────────────────────────

interface ThreadRow {
  id: string
  rollout_path: string | null
  created_at: number
  updated_at: number
  cwd: string
  title: string
  model: string | null
  reasoning_effort: string | null
  tokens_used: number
  first_user_message: string
  git_branch: string | null
  git_origin_url: string | null
  approval_mode: string
  source: string | null
  cli_version: string | null
  archived: number
}

interface RolloutStats {
  userTurns: number
  compactions: number
  toolCalls: Record<string, number>
}

function projectNameFromCwd(cwd: string): string {
  return cwd.split('/').at(-1) || cwd
}

// ── Rollout JSONL parsing ──────────────────────────────────────────────────────

function parseRolloutStats(raw: string): RolloutStats {
  let userTurns = 0
  let compactions = 0
  const toolCalls: Record<string, number> = {}

  for (const line of raw.split('\n')) {
    if (!line.trim()) continue
    let e: { type: string; payload?: Record<string, unknown> }
    try { e = JSON.parse(line) } catch { continue }
    if (e.type === 'compacted') { compactions++; continue }
    if (e.type === 'event_msg' && e.payload?.type === 'user_message') { userTurns++; continue }
    if (e.type === 'response_item' && e.payload?.type === 'function_call') {
      const name = (e.payload.name as string) || 'unknown'
      toolCalls[name] = (toolCalls[name] ?? 0) + 1
    }
  }
  return { userTurns, compactions, toolCalls }
}

function rowToSession(row: ThreadRow, stats: RolloutStats): CodexSession {
  return {
    id: row.id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    cwd: row.cwd,
    projectName: projectNameFromCwd(row.cwd),
    title: row.title,
    model: row.model || 'gpt-4o',
    tokensUsed: row.tokens_used,
    firstUserMessage: row.first_user_message,
    gitBranch: row.git_branch,
    gitOriginUrl: row.git_origin_url,
    approvalMode: row.approval_mode,
    archived: row.archived === 1,
    durationMs: (row.updated_at - row.created_at) * 1000,
    userTurns: stats.userTurns,
    compactions: stats.compactions,
  }
}

// ── Main data loader ───────────────────────────────────────────────────────────

export interface CodexLoadedData {
  sessions: CodexSession[]
  overview: CodexOverviewData
  analytics: CodexAnalyticsData
  tools: CodexToolsData
  commands: ShellCommandsData
  /** Internal: thread rows with rollout stats for detail page loading */
  _threads: Array<ThreadRow & { _stats: RolloutStats; _rolloutRelPath: string[] | null }>
}

export async function loadAllCodexData(
  codexHandle: FileSystemDirectoryHandle
): Promise<CodexLoadedData> {
  const db = await openDb(codexHandle)
  if (!db) throw new Error('Could not open state_5.sqlite — make sure you selected your ~/.codex folder')

  // Query all non-archived threads
  const rows = queryAll<ThreadRow>(db, 'SELECT * FROM threads WHERE archived = 0 ORDER BY created_at DESC')

  // Collect MCP tool names from thread_dynamic_tools (if table exists)
  const dynamicToolNames = new Set<string>()
  try {
    const dtRows = queryAll<{ name: string }>(db, 'SELECT DISTINCT name FROM thread_dynamic_tools')
    dtRows.forEach(r => dynamicToolNames.add(r.name))
  } catch { /* table may not exist */ }

  // For daily/hourly stats we also need archived=0 data (already have it via rows)
  const thirtyDaysAgo = Math.floor(Date.now() / 1000) - 30 * 24 * 60 * 60
  const sixtyDaysAgo = Math.floor(Date.now() / 1000) - 60 * 24 * 60 * 60

  const dailyRows30 = queryAll<{ day: string; sessions: number; tokens: number }>(
    db,
    `SELECT date(created_at, 'unixepoch') as day, COUNT(*) as sessions, COALESCE(SUM(tokens_used),0) as tokens
     FROM threads WHERE archived = 0 AND created_at >= ?
     GROUP BY day ORDER BY day`,
    [thirtyDaysAgo]
  )

  const dailyRows60 = queryAll<{ day: string; sessions: number; tokens: number }>(
    db,
    `SELECT date(created_at, 'unixepoch') as day, COUNT(*) as sessions, COALESCE(SUM(tokens_used),0) as tokens
     FROM threads WHERE archived = 0 AND created_at >= ?
     GROUP BY day ORDER BY day`,
    [sixtyDaysAgo]
  )

  const modelRows = queryAll<{ model: string; cnt: number }>(
    db,
    `SELECT COALESCE(NULLIF(model,''),'gpt-4o') as model, COUNT(*) as cnt
     FROM threads WHERE archived = 0 GROUP BY model ORDER BY cnt DESC`
  )

  const hourlyRows = queryAll<{ hour: number; cnt: number }>(
    db,
    `SELECT CAST(strftime('%H', created_at, 'unixepoch', 'localtime') AS INTEGER) as hour, COUNT(*) as cnt
     FROM threads WHERE archived = 0 GROUP BY hour ORDER BY hour`
  )

  const projectRows = queryAll<{ cwd: string; sessions: number; total_tokens: number; last_active: number; models: string | null }>(
    db,
    `SELECT cwd, COUNT(*) as sessions, COALESCE(SUM(tokens_used),0) as total_tokens,
            MAX(created_at) as last_active, GROUP_CONCAT(DISTINCT NULLIF(model,'')) as models
     FROM threads WHERE archived = 0
     GROUP BY cwd ORDER BY total_tokens DESC LIMIT 20`
  )

  db.close()

  // Read rollout JSONLs in parallel (batched to avoid too many concurrent reads)
  const BATCH = 20
  type RichThread = ThreadRow & { _stats: RolloutStats; _rolloutRelPath: string[] | null }
  const richThreads: RichThread[] = []

  for (let i = 0; i < rows.length; i += BATCH) {
    const batch = rows.slice(i, i + BATCH)
    const results = await Promise.all(
      batch.map(async (row) => {
        let stats: RolloutStats = { userTurns: 0, compactions: 0, toolCalls: {} }
        let relPath: string[] | null = null

        if (row.rollout_path) {
          relPath = absToRelSegments(row.rollout_path, codexHandle.name)
          if (relPath) {
            const raw = await readTextFile(codexHandle, ...relPath)
            if (raw) stats = parseRolloutStats(raw)
          }
        }
        return { ...row, _stats: stats, _rolloutRelPath: relPath } as RichThread
      })
    )
    richThreads.push(...results)
  }

  // Build sessions list
  const sessions = richThreads.map(t => rowToSession(t, t._stats))

  // Tool stats (aggregated from rollout scans)
  const toolMap = new Map<string, { total: number; sessions: Set<string> }>()
  for (const t of richThreads) {
    for (const [name, count] of Object.entries(t._stats.toolCalls)) {
      if (!toolMap.has(name)) toolMap.set(name, { total: 0, sessions: new Set() })
      const tm = toolMap.get(name)!
      tm.total += count
      tm.sessions.add(t.id)
    }
  }
  const toolList: CodexToolStat[] = Array.from(toolMap.entries())
    .map(([name, s]) => ({ name, totalCalls: s.total, sessionCount: s.sessions.size, isMcp: dynamicToolNames.has(name) }))
    .sort((a, b) => b.totalCalls - a.totalCalls)

  const totalCalls = toolList.reduce((s, t) => s + t.totalCalls, 0)
  const totalMcpCalls = toolList.filter(t => t.isMcp).reduce((s, t) => s + t.totalCalls, 0)

  const tools: CodexToolsData = {
    tools: toolList,
    totalCalls,
    totalNativeCalls: totalCalls - totalMcpCalls,
    totalMcpCalls,
    totalTools: toolList.length,
    topTool: toolList[0]?.name || '—',
  }

  // Commands
  const commands = buildCodexCommandsData(richThreads)

  // Overview
  const totalTokens = sessions.reduce((s, x) => s + x.tokensUsed, 0)
  const topProjects: CodexProjectStats[] = projectRows.map(r => ({
    cwd: r.cwd,
    projectName: projectNameFromCwd(r.cwd),
    sessions: r.sessions,
    totalTokens: r.total_tokens,
    lastActive: r.last_active,
    models: r.models ? r.models.split(',').filter(Boolean) : [],
  }))

  const overview: CodexOverviewData = {
    totalSessions: sessions.length,
    totalTokens,
    totalProjects: new Set(sessions.map(s => s.cwd)).size,
    avgTokensPerSession: sessions.length > 0 ? Math.round(totalTokens / sessions.length) : 0,
    recentSessions: sessions.slice(0, 10),
    topProjects: topProjects.slice(0, 10),
    dailyStats: dailyRows30.map(r => ({ date: r.day, sessions: r.sessions, tokens: r.tokens })),
    modelBreakdown: modelRows.map(r => ({ model: r.model, count: r.cnt })),
  }

  const analytics: CodexAnalyticsData = {
    dailyStats: dailyRows60.map(r => ({ date: r.day, sessions: r.sessions, tokens: r.tokens })),
    modelBreakdown: modelRows.map(r => ({ model: r.model, count: r.cnt })),
    topProjects,
    hourlyActivity: hourlyRows.map(r => ({ hour: r.hour, count: r.cnt })),
    toolStats: toolList,
  }

  return { sessions, overview, analytics, tools, commands, _threads: richThreads }
}

// ── Commands builder ───────────────────────────────────────────────────────────

const SHELL_TOOLS = new Set(['exec_command', 'shell', 'shell_command'])

function extractCmdString(toolName: string, args: Record<string, unknown>): string | null {
  if (toolName === 'exec_command') return typeof args.cmd === 'string' ? args.cmd : null
  if (SHELL_TOOLS.has(toolName)) {
    if (Array.isArray(args.command) && args.command.length > 0) {
      const last = args.command[args.command.length - 1]
      return typeof last === 'string' ? last : null
    }
    if (typeof args.command === 'string') return args.command
    if (typeof args.cmd === 'string') return args.cmd
  }
  return null
}

type RichThread = ThreadRow & { _stats: RolloutStats; _rolloutRelPath: string[] | null }

function buildCodexCommandsData(threads: RichThread[]): ShellCommandsData {
  // We already have toolCalls counts but not the actual command strings.
  // For the commands page, we'd need to re-parse the rollout files.
  // Store as empty — the commands page does a lazy full scan.
  const toolTotals: Record<string, number> = {}
  for (const t of threads) {
    for (const name of SHELL_TOOLS) {
      if (t._stats.toolCalls[name]) {
        toolTotals[name] = (toolTotals[name] ?? 0) + t._stats.toolCalls[name]
      }
    }
  }
  return {
    totalCommands: Object.values(toolTotals).reduce((a, b) => a + b, 0),
    uniqueBaseCommands: 0,
    categories: [],
    patterns: [],
    toolBreakdown: Object.entries(toolTotals).map(([tool, count]) => ({ tool, count })).sort((a, b) => b.count - a.count),
  }
}

/** Full commands scan — re-reads rollout files to extract actual command strings. */
export async function buildCodexCommandsFull(
  codexHandle: FileSystemDirectoryHandle,
  threads: RichThread[]
): Promise<ShellCommandsData> {
  const patternMap: Record<string, {
    baseCmd: string; subCmd: string | null; category: string
    toolName: string; count: number; sessions: Set<string>; exampleArgs: string
  }> = {}
  const toolTotals: Record<string, number> = {}

  for (const thread of threads) {
    if (!thread._rolloutRelPath) continue
    const raw = await readTextFile(codexHandle, ...thread._rolloutRelPath)
    if (!raw) continue

    for (const line of raw.split('\n')) {
      if (!line.trim()) continue
      let event: { type: string; payload?: Record<string, unknown> }
      try { event = JSON.parse(line) } catch { continue }
      if (event.type !== 'response_item') continue
      const payload = event.payload
      if (!payload || payload.type !== 'function_call') continue

      const toolName = payload.name as string
      if (!SHELL_TOOLS.has(toolName)) continue

      let args: Record<string, unknown> = {}
      try { args = JSON.parse((payload.arguments as string) || '{}') } catch { /* skip */ }

      const cmdStr = extractCmdString(toolName, args)
      if (!cmdStr) continue
      const normalized = normalizeCommand(cmdStr)
      if (!normalized) continue

      toolTotals[toolName] = (toolTotals[toolName] ?? 0) + 1
      const key = `${toolName}::${normalized.baseCmd}::${normalized.subCmd ?? ''}`
      if (!patternMap[key]) {
        patternMap[key] = { baseCmd: normalized.baseCmd, subCmd: normalized.subCmd, category: normalized.category, toolName, count: 0, sessions: new Set(), exampleArgs: normalized.args }
      }
      patternMap[key].count++
      patternMap[key].sessions.add(thread.id)
    }
  }

  const patterns: ShellCommandPattern[] = Object.values(patternMap)
    .map(p => ({ baseCmd: p.baseCmd, subCmd: p.subCmd, category: p.category, toolName: p.toolName, count: p.count, sessionCount: p.sessions.size, exampleArgs: p.exampleArgs }))
    .sort((a, b) => b.count - a.count)

  const totalCommands = patterns.reduce((s, p) => s + p.count, 0)
  const uniqueBaseCommands = new Set(patterns.map(p => p.baseCmd)).size
  const catMap: Record<string, { count: number; cmds: Set<string> }> = {}
  for (const p of patterns) {
    if (!catMap[p.category]) catMap[p.category] = { count: 0, cmds: new Set() }
    catMap[p.category].count += p.count
    catMap[p.category].cmds.add(p.baseCmd)
  }
  const categories: ShellCommandCategory[] = Object.entries(catMap)
    .map(([name, v]) => ({ name, count: v.count, commands: v.cmds.size }))
    .sort((a, b) => b.count - a.count)
  const toolBreakdown = Object.entries(toolTotals)
    .map(([tool, count]) => ({ tool, count }))
    .sort((a, b) => b.count - a.count)

  return { totalCommands, uniqueBaseCommands, categories, patterns, toolBreakdown }
}

// ── Session detail ─────────────────────────────────────────────────────────────

/**
 * Codex `function_call_output.output` is usually a string, but some rollout
 * versions store a structured object (e.g. `{ output, metadata }`). Normalize
 * to a string so downstream string ops (split/slice) never crash.
 */
function coerceToolOutput(raw: unknown): string {
  if (raw == null) return ''
  if (typeof raw === 'string') return raw
  if (typeof raw === 'object') {
    const o = raw as Record<string, unknown>
    if (typeof o.output === 'string') return o.output
    if (typeof o.content === 'string') return o.content
    try { return JSON.stringify(raw) } catch { return String(raw) }
  }
  return String(raw)
}

/**
 * Search one Codex session's entries for `query` (separator-insensitive, case-
 * insensitive). Matches your messages and the agent's replies; tool calls and
 * tool output are excluded. Mirrors `searchSessionEntries` in parse-claude.ts.
 */
export function searchCodexEntries(
  entries: CodexConversationEntry[],
  query: string,
  maxSnippets = 3,
): SessionSearchResult {
  const re = buildQueryRegex(query)
  if (!re) return { count: 0, snippets: [] }

  let count = 0
  const snippets: SessionSearchResult['snippets'] = []

  for (const entry of entries) {
    if (entry.type !== 'user' && entry.type !== 'assistant') continue
    const text = entry.text
    if (!text) continue
    re.lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = re.exec(text)) !== null) {
      count++
      if (snippets.length < maxSnippets) {
        snippets.push({ role: entry.type, snippet: makeSnippet(text, m.index, m[0].length) })
      }
      if (m[0].length === 0) re.lastIndex++ // guard against zero-width matches
    }
  }

  return { count, snippets }
}

export async function loadCodexSessionDetail(
  codexHandle: FileSystemDirectoryHandle,
  thread: RichThread
): Promise<CodexSessionDetail | null> {
  if (!thread._rolloutRelPath) return null

  const raw = await readTextFile(codexHandle, ...thread._rolloutRelPath)
  if (!raw) return null

  const entries: CodexConversationEntry[] = []
  const toolCallCounts: Record<string, number> = {}
  const callIdToName: Record<string, string> = {}
  let messageCount = 0
  let userMessages = 0
  let userTurns = 0
  let compactions = 0
  let totalToolCalls = 0

  for (const line of raw.split('\n').filter(Boolean)) {
    let event: { type: string; timestamp?: string; payload: Record<string, unknown> }
    try { event = JSON.parse(line) } catch { continue }

    if (event.type === 'compacted') { compactions++; continue }
    if (event.type === 'event_msg' && event.payload?.type === 'user_message') { userTurns++; continue }
    if (event.type === 'event_msg' && event.payload?.type === 'token_count') {
      const last = (event.payload.info as Record<string, unknown>)?.last_token_usage as Record<string, number> | undefined
      if (last && entries.length > 0) {
        const prev = entries[entries.length - 1]
        prev.inputTokens = last.input_tokens
        prev.outputTokens = last.output_tokens
      }
      continue
    }
    if (event.type !== 'response_item') continue

    const p = event.payload
    const ts = event.timestamp

    if (p.role === 'user') {
      const content = (p.content as Array<Record<string, string>>) || []
      for (const c of content) {
        if (c.type === 'input_text' && c.text) {
          if (c.text.startsWith('<') || c.text.startsWith('# AGENTS')) continue
          entries.push({ type: 'user', text: c.text, timestamp: ts })
          messageCount++; userMessages++; break
        }
      }
    } else if (p.role === 'assistant') {
      const content = (p.content as Array<Record<string, string>>) || []
      for (const c of content) {
        if (c.type === 'output_text' && c.text) {
          entries.push({ type: 'assistant', text: c.text, timestamp: ts })
          messageCount++; break
        }
      }
    } else if (p.type === 'function_call') {
      const name = (p.name as string) || 'unknown'
      const callId = (p.call_id as string) || ''
      let args: Record<string, unknown> = {}
      try { args = JSON.parse((p.arguments as string) || '{}') } catch { /* ignore */ }
      callIdToName[callId] = name
      toolCallCounts[name] = (toolCallCounts[name] ?? 0) + 1
      totalToolCalls++
      entries.push({ type: 'tool_call', toolName: name, toolArgs: args, callId, timestamp: ts })
    } else if (p.type === 'function_call_output') {
      const callId = (p.call_id as string) || ''
      entries.push({ type: 'tool_result', toolName: callIdToName[callId] || 'unknown', toolOutput: coerceToolOutput(p.output), callId, timestamp: ts })
    }
  }

  return {
    meta: {
      id: thread.id,
      title: thread.first_user_message || thread.title || '',
      cwd: thread.cwd,
      projectName: projectNameFromCwd(thread.cwd),
      model: thread.model || 'gpt-4o',
      reasoningEffort: thread.reasoning_effort,
      tokensUsed: thread.tokens_used,
      createdAt: thread.created_at,
      updatedAt: thread.updated_at,
      durationMs: (thread.updated_at - thread.created_at) * 1000,
      source: thread.source || 'vscode',
      approvalMode: thread.approval_mode,
      cliVersion: thread.cli_version || '',
      gitBranch: thread.git_branch,
      gitOriginUrl: thread.git_origin_url,
    },
    toolCallCounts,
    messageCount,
    userMessages,
    userTurns,
    compactions,
    totalToolCalls,
    entries,
  }
}
