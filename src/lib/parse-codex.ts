import path from 'path'
import os from 'os'
import fs from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { normalizeCommand } from './cmd-patterns'
import type {
  CodexSession,
  CodexOverviewData,
  CodexAnalyticsData,
  CodexProjectStats,
  CodexDayStats,
  CodexSessionDetail,
  CodexConversationEntry,
  ShellCommandPattern,
  ShellCommandCategory,
  ShellCommandsData,
} from './types'

// Keep local aliases for readability within this file
type CodexCommandPattern  = ShellCommandPattern
type CodexCommandCategory = ShellCommandCategory
type CodexCommandsData    = ShellCommandsData

const DB_PATH = path.join(os.homedir(), '.codex', 'state_5.sqlite')

function openDb(): DatabaseSync {
  return new DatabaseSync(DB_PATH, { readOnly: true })
}

function projectNameFromCwd(cwd: string): string {
  return path.basename(cwd)
}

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

function scanRolloutStats(rolloutPath: string | null): { userTurns: number; compactions: number } {
  if (!rolloutPath) return { userTurns: 0, compactions: 0 }
  let userTurns = 0
  let compactions = 0
  try {
    const raw = fs.readFileSync(rolloutPath, 'utf-8')
    for (const line of raw.split('\n')) {
      if (!line.trim()) continue
      const e = JSON.parse(line) as { type: string; payload?: Record<string, unknown> }
      if (e.type === 'compacted') {
        compactions++
      } else if (e.type === 'event_msg' && (e.payload as Record<string, unknown>)?.type === 'user_message') {
        userTurns++
      }
    }
  } catch {
    // unreadable file
  }
  return { userTurns, compactions }
}

function rowToSession(row: ThreadRow): CodexSession {
  const { userTurns, compactions } = scanRolloutStats(row.rollout_path)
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
    userTurns,
    compactions,
  }
}

export function getAllCodexSessions(includeArchived = false): CodexSession[] {
  const db = openDb()
  const query = includeArchived
    ? 'SELECT * FROM threads ORDER BY created_at DESC'
    : 'SELECT * FROM threads WHERE archived = 0 ORDER BY created_at DESC'
  const rows = db.prepare(query).all() as unknown as ThreadRow[]
  db.close()
  return rows.map(rowToSession)
}

export function getCodexOverviewData(): CodexOverviewData {
  const db = openDb()

  // Summary stats
  const summary = db
    .prepare(
      `SELECT COUNT(*) as total, COALESCE(SUM(tokens_used), 0) as tokens, COUNT(DISTINCT cwd) as projects
       FROM threads WHERE archived = 0`
    )
    .get() as { total: number; tokens: number; projects: number }

  // Recent sessions (last 10)
  const recentRows = db
    .prepare(
      `SELECT * FROM threads WHERE archived = 0 ORDER BY created_at DESC LIMIT 10`
    )
    .all() as unknown as ThreadRow[]

  // Top projects by total tokens
  const projectRows = db
    .prepare(
      `SELECT cwd, COUNT(*) as sessions, COALESCE(SUM(tokens_used), 0) as total_tokens,
              MAX(created_at) as last_active,
              GROUP_CONCAT(DISTINCT NULLIF(model, '')) as models
       FROM threads WHERE archived = 0
       GROUP BY cwd
       ORDER BY total_tokens DESC
       LIMIT 10`
    )
    .all() as Array<{
    cwd: string
    sessions: number
    total_tokens: number
    last_active: number
    models: string | null
  }>

  // Daily stats — last 30 days
  const thirtyDaysAgo = Math.floor(Date.now() / 1000) - 30 * 24 * 60 * 60
  const dailyRows = db
    .prepare(
      `SELECT date(created_at, 'unixepoch') as day, COUNT(*) as sessions, COALESCE(SUM(tokens_used), 0) as tokens
       FROM threads WHERE archived = 0 AND created_at >= ?
       GROUP BY day ORDER BY day`
    )
    .all(thirtyDaysAgo) as Array<{ day: string; sessions: number; tokens: number }>

  // Model breakdown
  const modelRows = db
    .prepare(
      `SELECT COALESCE(NULLIF(model, ''), 'gpt-4o') as model, COUNT(*) as cnt
       FROM threads WHERE archived = 0 GROUP BY model ORDER BY cnt DESC`
    )
    .all() as Array<{ model: string; cnt: number }>

  db.close()

  const topProjects: CodexProjectStats[] = projectRows.map(r => ({
    cwd: r.cwd,
    projectName: projectNameFromCwd(r.cwd),
    sessions: r.sessions,
    totalTokens: r.total_tokens,
    lastActive: r.last_active,
    models: r.models ? r.models.split(',').filter(Boolean) : [],
  }))

  const dailyStats: CodexDayStats[] = dailyRows.map(r => ({
    date: r.day,
    sessions: r.sessions,
    tokens: r.tokens,
  }))

  return {
    totalSessions: summary.total,
    totalTokens: summary.tokens || 0,
    totalProjects: summary.projects,
    avgTokensPerSession:
      summary.total > 0 ? Math.round((summary.tokens || 0) / summary.total) : 0,
    recentSessions: recentRows.map(rowToSession),
    topProjects,
    dailyStats,
    modelBreakdown: modelRows.map(r => ({ model: r.model, count: r.cnt })),
  }
}

export function getCodexSessions(
  limit = 100,
  offset = 0,
  search = ''
): { sessions: CodexSession[]; total: number } {
  const db = openDb()

  const whereClause = search
    ? `WHERE archived = 0 AND (first_user_message LIKE ? OR title LIKE ? OR cwd LIKE ?)`
    : `WHERE archived = 0`
  const params: (string | number)[] = search
    ? [`%${search}%`, `%${search}%`, `%${search}%`]
    : []

  const total = (
    db.prepare(`SELECT COUNT(*) as cnt FROM threads ${whereClause}`).get(...params) as {
      cnt: number
    }
  ).cnt

  const rows = db
    .prepare(
      `SELECT * FROM threads ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset) as unknown as ThreadRow[]

  db.close()

  return { sessions: rows.map(rowToSession), total }
}

export function getCodexSessionDetail(id: string): CodexSessionDetail | null {
  const db = openDb()
  const thread = db
    .prepare('SELECT * FROM threads WHERE id = ?')
    .get(id) as unknown as ThreadRow | undefined
  db.close()

  if (!thread || !thread.rollout_path) return null

  const entries: CodexConversationEntry[] = []
  const toolCallCounts: Record<string, number> = {}
  const callIdToName: Record<string, string> = {}
  let messageCount = 0
  let userMessages = 0
  let userTurns = 0
  let compactions = 0
  let totalToolCalls = 0

  try {
    const raw = fs.readFileSync(thread.rollout_path, 'utf-8')
    const lines = raw.split('\n').filter(Boolean)

    for (const line of lines) {
      const event = JSON.parse(line) as {
        type: string
        timestamp?: string
        payload: Record<string, unknown>
      }

      if (event.type === 'compacted') {
        compactions++
        continue
      }

      if (event.type === 'event_msg' && event.payload?.type === 'user_message') {
        userTurns++
      }

      if (event.type !== 'response_item') continue
      const p = event.payload as Record<string, unknown>
      const ts = event.timestamp

      if (p.role === 'user') {
        const content = (p.content as Array<Record<string, string>>) || []
        for (const c of content) {
          if (c.type === 'input_text' && c.text) {
            // Skip system-injected context (XML tags, AGENTS.md headers)
            if (c.text.startsWith('<') || c.text.startsWith('# AGENTS')) continue
            entries.push({ type: 'user', text: c.text, timestamp: ts })
            messageCount++
            userMessages++
            break
          }
        }
      } else if (p.role === 'assistant') {
        const content = (p.content as Array<Record<string, string>>) || []
        for (const c of content) {
          if (c.type === 'output_text' && c.text) {
            entries.push({ type: 'assistant', text: c.text, timestamp: ts })
            messageCount++
            break
          }
        }
      } else if (p.type === 'function_call') {
        const name = (p.name as string) || 'unknown'
        const callId = (p.call_id as string) || ''
        let args: Record<string, unknown> = {}
        try {
          args = JSON.parse((p.arguments as string) || '{}')
        } catch {
          // ignore malformed args
        }
        callIdToName[callId] = name
        toolCallCounts[name] = (toolCallCounts[name] ?? 0) + 1
        totalToolCalls++
        entries.push({ type: 'tool_call', toolName: name, toolArgs: args, callId, timestamp: ts })
      } else if (p.type === 'function_call_output') {
        const callId = (p.call_id as string) || ''
        entries.push({
          type: 'tool_result',
          toolName: callIdToName[callId] || 'unknown',
          toolOutput: (p.output as string) || '',
          callId,
          timestamp: ts,
        })
      }
    }
  } catch {
    // If JSONL is unreadable, return minimal detail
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

export function getCodexProjectSessions(cwd: string): CodexSession[] {
  const db = openDb()
  const rows = db
    .prepare('SELECT * FROM threads WHERE archived = 0 AND cwd = ? ORDER BY created_at DESC')
    .all(cwd) as unknown as ThreadRow[]
  db.close()
  return rows.map(rowToSession)
}

export function getCodexToolCallStats(): {
  tools: Array<{ name: string; totalCalls: number; sessionCount: number; isMcp: boolean }>
  totalCalls: number
  totalNativeCalls: number
  totalMcpCalls: number
} {
  const db = openDb()
  const threads = db
    .prepare('SELECT id, rollout_path FROM threads WHERE archived = 0 AND rollout_path IS NOT NULL')
    .all() as unknown as Array<{ id: string; rollout_path: string }>

  // All tool names registered as dynamic (MCP) tools across any session
  const dynamicToolNames = new Set<string>(
    (
      db.prepare('SELECT DISTINCT name FROM thread_dynamic_tools').all() as unknown as Array<{
        name: string
      }>
    ).map(r => r.name)
  )
  db.close()

  const toolMap: Record<string, { total: number; sessions: Set<string> }> = {}

  for (const thread of threads) {
    try {
      const raw = fs.readFileSync(thread.rollout_path, 'utf-8')
      for (const line of raw.split('\n')) {
        if (!line.trim()) continue
        const event = JSON.parse(line) as { type: string; payload?: Record<string, unknown> }
        if (event.type === 'response_item' && event.payload?.type === 'function_call') {
          const name = (event.payload.name as string) || 'unknown'
          if (!toolMap[name]) toolMap[name] = { total: 0, sessions: new Set() }
          toolMap[name].total++
          toolMap[name].sessions.add(thread.id)
        }
      }
    } catch {
      // skip unreadable files
    }
  }

  const tools = Object.entries(toolMap)
    .map(([name, s]) => ({
      name,
      totalCalls: s.total,
      sessionCount: s.sessions.size,
      isMcp: dynamicToolNames.has(name),
    }))
    .sort((a, b) => b.totalCalls - a.totalCalls)

  const totalCalls = tools.reduce((s, t) => s + t.totalCalls, 0)
  const totalMcpCalls = tools.filter(t => t.isMcp).reduce((s, t) => s + t.totalCalls, 0)

  return { tools, totalCalls, totalNativeCalls: totalCalls - totalMcpCalls, totalMcpCalls }
}

// ── exec_command / shell aggregation ─────────────────────────────────────────
// normalizeCommand is imported from ./cmd-patterns

/** Extract the raw command string from a function_call payload based on tool name */
function extractCmdString(
  toolName: string,
  args: Record<string, unknown>
): string | null {
  if (toolName === 'exec_command') {
    // cmd is always a string: {"cmd": "rg -n foo /path/to/file"}
    return typeof args.cmd === 'string' ? args.cmd : null
  }
  if (toolName === 'shell' || toolName === 'shell_command') {
    // command is an array like ["bash", "-lc", "<actual cmd>"]
    // or occasionally a plain string
    if (Array.isArray(args.command) && args.command.length > 0) {
      // Last element is the real command string passed to bash -lc
      const last = args.command[args.command.length - 1]
      return typeof last === 'string' ? last : null
    }
    if (typeof args.command === 'string') return args.command
    // fallback: some versions use "cmd"
    if (typeof args.cmd === 'string') return args.cmd
  }
  return null
}

const SHELL_TOOL_NAMES = new Set(['exec_command', 'shell', 'shell_command'])

export function getCodexCommandPatterns(): CodexCommandsData {
  const db = openDb()
  const threads = db
    .prepare('SELECT id, rollout_path FROM threads WHERE archived = 0 AND rollout_path IS NOT NULL')
    .all() as unknown as Array<{ id: string; rollout_path: string }>
  db.close()

  const patternMap: Record<
    string,
    {
      baseCmd: string
      subCmd: string | null
      category: string
      toolName: string
      count: number
      sessions: Set<string>
      exampleArgs: string
    }
  > = {}

  const toolTotals: Record<string, number> = {}

  for (const thread of threads) {
    try {
      const raw = fs.readFileSync(thread.rollout_path, 'utf-8')
      for (const line of raw.split('\n')) {
        if (!line.trim()) continue
        const event = JSON.parse(line) as { type: string; payload?: Record<string, unknown> }
        if (event.type !== 'response_item') continue
        const payload = event.payload
        if (!payload || payload.type !== 'function_call') continue

        const toolName = payload.name as string
        if (!SHELL_TOOL_NAMES.has(toolName)) continue

        let args: Record<string, unknown> = {}
        try {
          args = JSON.parse((payload.arguments as string) || '{}')
        } catch {
          // skip malformed
        }

        const cmdStr = extractCmdString(toolName, args)
        if (!cmdStr) continue

        const normalized = normalizeCommand(cmdStr)
        if (!normalized) continue

        toolTotals[toolName] = (toolTotals[toolName] ?? 0) + 1

        // Keyed by base+subCmd+toolName so exec_command and shell are separate rows
        const key = `${toolName}::${normalized.baseCmd}::${normalized.subCmd ?? ''}`
        if (!patternMap[key]) {
          patternMap[key] = {
            baseCmd: normalized.baseCmd,
            subCmd: normalized.subCmd,
            category: normalized.category,
            toolName,
            count: 0,
            sessions: new Set(),
            exampleArgs: normalized.args,
          }
        }
        patternMap[key].count++
        patternMap[key].sessions.add(thread.id)
      }
    } catch {
      // skip unreadable files
    }
  }

  const patterns: CodexCommandPattern[] = Object.values(patternMap)
    .map(p => ({
      baseCmd: p.baseCmd,
      subCmd: p.subCmd,
      category: p.category,
      toolName: p.toolName,
      count: p.count,
      sessionCount: p.sessions.size,
      exampleArgs: p.exampleArgs,
    }))
    .sort((a, b) => b.count - a.count)

  const totalCommands = patterns.reduce((s, p) => s + p.count, 0)
  const uniqueBaseCommands = new Set(patterns.map(p => p.baseCmd)).size

  const catMap: Record<string, { count: number; cmds: Set<string> }> = {}
  for (const p of patterns) {
    if (!catMap[p.category]) catMap[p.category] = { count: 0, cmds: new Set() }
    catMap[p.category].count += p.count
    catMap[p.category].cmds.add(p.baseCmd)
  }
  const categories: CodexCommandCategory[] = Object.entries(catMap)
    .map(([name, v]) => ({ name, count: v.count, commands: v.cmds.size }))
    .sort((a, b) => b.count - a.count)

  const toolBreakdown = Object.entries(toolTotals)
    .map(([tool, count]) => ({ tool, count }))
    .sort((a, b) => b.count - a.count)

  return { totalCommands, uniqueBaseCommands, categories, patterns, toolBreakdown }
}

export function getCodexAnalyticsData(): CodexAnalyticsData {
  const db = openDb()

  // Daily stats — last 60 days
  const sixtyDaysAgo = Math.floor(Date.now() / 1000) - 60 * 24 * 60 * 60
  const dailyRows = db
    .prepare(
      `SELECT date(created_at, 'unixepoch') as day, COUNT(*) as sessions, COALESCE(SUM(tokens_used), 0) as tokens
       FROM threads WHERE archived = 0 AND created_at >= ?
       GROUP BY day ORDER BY day`
    )
    .all(sixtyDaysAgo) as Array<{ day: string; sessions: number; tokens: number }>

  // Model breakdown
  const modelRows = db
    .prepare(
      `SELECT COALESCE(NULLIF(model, ''), 'gpt-4o') as model, COUNT(*) as cnt
       FROM threads WHERE archived = 0 GROUP BY model ORDER BY cnt DESC`
    )
    .all() as Array<{ model: string; cnt: number }>

  // Top projects
  const projectRows = db
    .prepare(
      `SELECT cwd, COUNT(*) as sessions, COALESCE(SUM(tokens_used), 0) as total_tokens,
              MAX(created_at) as last_active,
              GROUP_CONCAT(DISTINCT NULLIF(model, '')) as models
       FROM threads WHERE archived = 0
       GROUP BY cwd ORDER BY total_tokens DESC LIMIT 20`
    )
    .all() as Array<{
    cwd: string
    sessions: number
    total_tokens: number
    last_active: number
    models: string | null
  }>

  // Hourly activity
  const hourlyRows = db
    .prepare(
      `SELECT CAST(strftime('%H', created_at, 'unixepoch', 'localtime') AS INTEGER) as hour,
              COUNT(*) as cnt
       FROM threads WHERE archived = 0
       GROUP BY hour ORDER BY hour`
    )
    .all() as Array<{ hour: number; cnt: number }>

  db.close()

  const { tools: toolStats } = getCodexToolCallStats()

  return {
    dailyStats: dailyRows.map(r => ({ date: r.day, sessions: r.sessions, tokens: r.tokens })),
    modelBreakdown: modelRows.map(r => ({ model: r.model, count: r.cnt })),
    topProjects: projectRows.map(r => ({
      cwd: r.cwd,
      projectName: projectNameFromCwd(r.cwd),
      sessions: r.sessions,
      totalTokens: r.total_tokens,
      lastActive: r.last_active,
      models: r.models ? r.models.split(',').filter(Boolean) : [],
    })),
    hourlyActivity: hourlyRows.map(r => ({ hour: r.hour, count: r.cnt })),
    toolStats,
  }
}
