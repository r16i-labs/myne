/**
 * Browser-compatible Codex data parser.
 * Reads ~/.codex via sql.js (WASM SQLite) + the local read-only endpoint.
 */

import initSqlJs, { type Database } from 'sql.js'
import { normalizeCommand } from './cmd-patterns'
import { readBinaryFile, readTextFile, type Dir, type Entry, absToRelSegments, getSubDir, listEntries, sessionCache, skipUnreadableFolder } from './fs-access'
import type {
  CodexSession,
  SessionOrigin,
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
import { activeTimer } from './parse-claude'

// ── sql.js initialisation ──────────────────────────────────────────────────────

let _SQL: Awaited<ReturnType<typeof initSqlJs>> | null = null

async function getSql() {
  if (!_SQL) {
    _SQL = await initSqlJs({ locateFile: () => '/sql-wasm.wasm' })
  }
  return _SQL
}

async function openDb(codexHandle: Dir): Promise<Database | null> {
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
  /** Newer DBs only: 'user' | 'subagent' | 'guardian_review' | … */
  thread_source?: string | null
  cli_version: string | null
  archived: number
}

interface RolloutStats {
  activeMs: number
  userTurns: number
  compactions: number
  toolCalls: Record<string, number>
}

function projectNameFromCwd(cwd: string): string {
  return cwd.split('/').at(-1) || cwd
}

type RichThread = ThreadRow & { _stats: RolloutStats; _rolloutRelPath: string[] | null }

// ── Rollout JSONL parsing ──────────────────────────────────────────────────────

// Typed prompts are user-role messages, but Codex injects context the same
// way (AGENTS.md, environment, skills, app state). A message counts as a
// prompt if any text block isn't injected context.
const INJECTED_CONTEXT = /^\s*(<(environment_context|user_instructions|recommended_plugins|subagent_notification|skill|turn_aborted|in-app-browser-context|external_codex_apps_)|# AGENTS\.md instructions|# In app browser)/

function isUserPrompt(p: Record<string, unknown>): boolean {
  if (p.type !== 'message' || p.role !== 'user' || !Array.isArray(p.content)) return false
  return p.content.some((c: { type?: string; text?: string }) =>
    c?.type === 'input_text' && !!c.text?.trim() && !INJECTED_CONTEXT.test(c.text))
}

// Newer Codex logs most tools (exec, apply_patch) as custom_tool_call
const TOOL_CALL_TYPES = new Set(['function_call', 'custom_tool_call'])
const TOOL_OUTPUT_TYPES = new Set(['function_call_output', 'custom_tool_call_output'])

function parseRolloutStats(raw: string): RolloutStats {
  let userTurns = 0
  let compactions = 0
  const toolCalls: Record<string, number> = {}
  const active = activeTimer()

  for (const line of raw.split('\n')) {
    if (!line.trim()) continue
    let e: { type: string; timestamp?: string; payload?: Record<string, unknown> }
    try { e = JSON.parse(line) } catch { continue }
    const isPrompt = e.type === 'response_item' && !!e.payload && isUserPrompt(e.payload)
    if (e.timestamp) active.tick(Date.parse(e.timestamp), isPrompt)
    if (e.type === 'compacted') { compactions++; continue }
    if (e.type !== 'response_item' || !e.payload) continue
    if (isPrompt) userTurns++
    else if (TOOL_CALL_TYPES.has(e.payload.type as string)) {
      const name = (e.payload.name as string) || 'unknown'
      toolCalls[name] = (toolCalls[name] ?? 0) + 1
    }
  }
  return { activeMs: active.ms, userTurns, compactions, toolCalls }
}

// Subagent threads (spawned workers, guardian approval reviews) store their
// parent in a JSON `source`; `codex exec` runs are headless.
function threadOrigin(row: ThreadRow): SessionOrigin {
  if (row.source?.startsWith('{') || row.thread_source === 'subagent' || row.thread_source === 'guardian_review') {
    return 'subagent'
  }
  return row.source === 'exec' ? 'headless' : 'interactive'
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
    activeMs: stats.activeMs,
    userTurns: stats.userTurns,
    totalToolCalls: Object.values(stats.toolCalls).reduce((a, b) => a + b, 0),
    compactions: stats.compactions,
    origin: threadOrigin(row),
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
  _threads: RichThread[]
  /** Internal: MCP tool names, so views can be rebuilt from a thread subset */
  _mcpNames: Set<string>
}

export async function loadAllCodexData(
  codexHandle: Dir
): Promise<CodexLoadedData> {
  const db = await openDb(codexHandle)
  if (!db) throw new Error('Could not open ~/.codex/state_5.sqlite')

  // Non-archived top-level threads. Subagent threads belong to their parent
  // session, matching how Claude subagent files are left out.
  const rows = queryAll<ThreadRow>(db, 'SELECT * FROM threads WHERE archived = 0 ORDER BY created_at DESC')
    .filter(r => threadOrigin(r) !== 'subagent')

  // Collect MCP tool names from thread_dynamic_tools (if table exists)
  const mcpNames = new Set<string>()
  try {
    const dtRows = queryAll<{ name: string }>(db, 'SELECT DISTINCT name FROM thread_dynamic_tools')
    dtRows.forEach(r => mcpNames.add(r.name))
  } catch { /* table may not exist */ }

  db.close()

  // Bump the cache version when parseRolloutStats changes.
  const cache = await sessionCache<RolloutStats>(codexHandle.root, 1)
  // A batch can contain many rollouts from the same day. Share that listing.
  const listings = new Map<string, Promise<Map<string, Entry>>>()
  async function rolloutStats(parts: string[]) {
    const parent = parts.slice(0, -1)
    const key = parent.join('/')
    let entries = listings.get(key)
    if (!entries) {
      entries = listEntries(getSubDir(codexHandle, ...parent))
        .catch(skipUnreadableFolder)
        .then(rows => new Map(rows.map(e => [e.name, e])))
      listings.set(key, entries)
    }
    const file = (await entries).get(parts[parts.length - 1])
    if (file?.kind !== 'file') return
    return cache.read(parts.join('/'), file, async () => {
      const raw = await readTextFile(codexHandle, ...parts)
      return raw === null ? undefined : parseRolloutStats(raw)
    })
  }

  // Read rollout JSONLs in parallel (batched to avoid too many concurrent reads)
  const BATCH = 20
  const richThreads: RichThread[] = []

  for (let i = 0; i < rows.length; i += BATCH) {
    const batch = rows.slice(i, i + BATCH)
    const results = await Promise.all(
      batch.map(async (row) => {
        let stats: RolloutStats = { activeMs: 0, userTurns: 0, compactions: 0, toolCalls: {} }
        let relPath: string[] | null = null

        if (row.rollout_path) {
          relPath = absToRelSegments(row.rollout_path, codexHandle.name)
          if (relPath && ['sessions', 'archived_sessions'].includes(relPath[0])) {
            stats = await rolloutStats(relPath) ?? stats
          }
        }
        return { ...row, _stats: stats, _rolloutRelPath: relPath } as RichThread
      })
    )
    richThreads.push(...results)
  }

  await cache.save()
  return {
    ...buildCodexData(richThreads, mcpNames),
    commands: buildCodexCommandsData(richThreads),
    _threads: richThreads,
    _mcpNames: mcpNames,
  }
}

const utcDay = (unixSec: number) => new Date(unixSec * 1000).toISOString().slice(0, 10)

function buildCodexDailyStats(threads: RichThread[], days: number): CodexDayStats[] {
  const since = Math.floor(Date.now() / 1000) - days * 24 * 60 * 60
  const map = new Map<string, CodexDayStats>()
  for (const t of threads) {
    if (t.created_at < since) continue
    const date = utcDay(t.created_at)
    const ex = map.get(date) ?? { date, sessions: 0, tokens: 0 }
    ex.sessions++
    ex.tokens += t.tokens_used || 0
    map.set(date, ex)
  }
  return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date))
}

/** Sessions + aggregates for a set of threads. Pure, so views can re-run it on a subset. */
export function buildCodexData(
  threads: RichThread[],
  mcpNames: Set<string>,
): Pick<CodexLoadedData, 'sessions' | 'overview' | 'analytics' | 'tools'> {
  const sessions = threads.map(t => rowToSession(t, t._stats))

  // Tool stats (aggregated from rollout scans)
  const toolMap = new Map<string, { total: number; sessions: Set<string> }>()
  for (const t of threads) {
    for (const [name, count] of Object.entries(t._stats.toolCalls)) {
      if (!toolMap.has(name)) toolMap.set(name, { total: 0, sessions: new Set() })
      const tm = toolMap.get(name)!
      tm.total += count
      tm.sessions.add(t.id)
    }
  }
  const toolList: CodexToolStat[] = Array.from(toolMap.entries())
    .map(([name, s]) => ({ name, totalCalls: s.total, sessionCount: s.sessions.size, isMcp: mcpNames.has(name) }))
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

  const modelCounts = new Map<string, number>()
  const hourCounts = new Map<number, number>()
  const projectMap = new Map<string, CodexProjectStats & { _models: Set<string> }>()
  for (const t of threads) {
    const model = t.model || 'gpt-4o'
    modelCounts.set(model, (modelCounts.get(model) ?? 0) + 1)
    const hour = new Date(t.created_at * 1000).getHours()
    hourCounts.set(hour, (hourCounts.get(hour) ?? 0) + 1)
    const p = projectMap.get(t.cwd) ?? {
      cwd: t.cwd, projectName: projectNameFromCwd(t.cwd), sessions: 0, totalTokens: 0, lastActive: 0, models: [], _models: new Set<string>(),
    }
    p.sessions++
    p.totalTokens += t.tokens_used || 0
    p.lastActive = Math.max(p.lastActive, t.created_at)
    if (t.model) p._models.add(t.model)
    projectMap.set(t.cwd, p)
  }
  const modelBreakdown = Array.from(modelCounts.entries())
    .map(([model, count]) => ({ model, count }))
    .sort((a, b) => b.count - a.count)
  const topProjects: CodexProjectStats[] = Array.from(projectMap.values())
    .sort((a, b) => b.totalTokens - a.totalTokens)
    .slice(0, 20)
    .map(({ _models, ...p }) => ({ ...p, models: Array.from(_models) }))

  const totalTokens = sessions.reduce((s, x) => s + x.tokensUsed, 0)
  const overview: CodexOverviewData = {
    totalSessions: sessions.length,
    totalTokens,
    totalProjects: projectMap.size,
    avgTokensPerSession: sessions.length > 0 ? Math.round(totalTokens / sessions.length) : 0,
    recentSessions: sessions.slice(0, 10),
    topProjects: topProjects.slice(0, 10),
    dailyStats: buildCodexDailyStats(threads, 30),
    modelBreakdown,
  }

  const analytics: CodexAnalyticsData = {
    dailyStats: buildCodexDailyStats(threads, 60),
    modelBreakdown,
    topProjects,
    hourlyActivity: Array.from(hourCounts.entries()).map(([hour, count]) => ({ hour, count })).sort((a, b) => a.hour - b.hour),
    toolStats: toolList,
  }

  return { sessions, overview, analytics, tools }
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
  codexHandle: Dir,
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
  // custom_tool_call_output: an array of { type: 'input_text', text } blocks
  if (Array.isArray(raw)) return raw.map(b => typeof b?.text === 'string' ? b.text : JSON.stringify(b)).join('\n')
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
  codexHandle: Dir,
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
    if (isUserPrompt(p)) userTurns++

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
    } else if (TOOL_CALL_TYPES.has(p.type as string)) {
      const name = (p.name as string) || 'unknown'
      const callId = (p.call_id as string) || ''
      // function_call carries JSON `arguments`; custom_tool_call a raw `input` string
      let args: Record<string, unknown> = {}
      if (p.type === 'custom_tool_call') args = { input: p.input }
      else try { args = JSON.parse((p.arguments as string) || '{}') } catch { /* ignore */ }
      callIdToName[callId] = name
      toolCallCounts[name] = (toolCallCounts[name] ?? 0) + 1
      totalToolCalls++
      entries.push({ type: 'tool_call', toolName: name, toolArgs: args, callId, timestamp: ts })
    } else if (TOOL_OUTPUT_TYPES.has(p.type as string)) {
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
      activeMs: thread._stats.activeMs,
      source: thread.source || 'vscode',
      origin: threadOrigin(thread),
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
