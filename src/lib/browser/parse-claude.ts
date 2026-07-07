/**
 * Browser-compatible Claude data parser.
 * Replaces src/lib/parse-claude.ts (Node.js/fs) with File System Access API.
 */

import { normalizeCommand, extractRepresentativeLine } from './cmd-patterns'
import { getSubDir, listFiles, listDirs, readTextFile } from './fs-access'
import type {
  SessionEntry,
  SessionMeta,
  ActiveSessionInfo,
  OverviewData,
  SessionDetail,
  DayStats,
  ToolStats,
  McpServerStats,
  ToolsData,
  ProjectStats,
  AnalyticsData,
  ShellCommandsData,
  ShellCommandPattern,
  ShellCommandCategory,
} from '../types'

function slugToDisplayPath(slug: string): string {
  return '/' + slug.replace(/^-/, '').replace(/-/g, '/')
}

function parseSessionText(raw: string, virtualPath: string): SessionMeta | null {
  if (!raw.trim()) return null
  const lines = raw.split('\n').filter(l => l.trim())
  if (lines.length === 0) return null

  let startTime = ''
  let endTime = ''
  let userMessages = 0
  let userTurns = 0
  let assistantMessages = 0
  let inputTokens = 0
  let outputTokens = 0
  const models = new Set<string>()
  const toolCalls: Record<string, number> = {}
  let entrypoint = ''
  let cwd = ''
  let gitBranch = ''
  let firstUserMessage = ''
  let sessionId = ''
  let compactions = 0
  const compactionPreTokens: number[] = []

  for (const line of lines) {
    let entry: SessionEntry
    try { entry = JSON.parse(line) } catch { continue }

    if (!sessionId && entry.sessionId) sessionId = entry.sessionId
    if (!cwd && entry.cwd) cwd = entry.cwd
    if (!gitBranch && entry.gitBranch) gitBranch = entry.gitBranch
    if (!entrypoint && entry.entrypoint) entrypoint = entry.entrypoint

    if (entry.timestamp) {
      if (!startTime) startTime = entry.timestamp
      endTime = entry.timestamp
    }

    if (entry.type === 'user' && !entry.isCompactSummary) {
      userMessages++
      const content = entry.message?.content
      const hasText =
        typeof content === 'string' ||
        (Array.isArray(content) && content.some(b => b.type === 'text'))
      if (hasText) {
        userTurns++
        if (!firstUserMessage) {
          if (typeof content === 'string') {
            firstUserMessage = content.slice(0, 150)
          } else if (Array.isArray(content)) {
            const tb = content.find(b => b.type === 'text')
            if (tb?.text) firstUserMessage = tb.text.slice(0, 150)
          }
        }
      }
    }

    if (entry.type === 'system' && entry.subtype === 'compact_boundary' && entry.compactMetadata) {
      compactions++
      compactionPreTokens.push(entry.compactMetadata.preTokens)
    }

    if (entry.type === 'assistant' && entry.message) {
      assistantMessages++
      const msg = entry.message
      if (msg.model) models.add(msg.model)
      if (msg.usage) {
        inputTokens += msg.usage.input_tokens || 0
        outputTokens += msg.usage.output_tokens || 0
      }
      if (Array.isArray(msg.content)) {
        for (const block of msg.content) {
          if (block.type === 'tool_use' && block.name) {
            toolCalls[block.name] = (toolCalls[block.name] || 0) + 1
          }
        }
      }
    }
  }

  const durationMs =
    startTime && endTime
      ? new Date(endTime).getTime() - new Date(startTime).getTime()
      : 0

  const modelArr = Array.from(models)
  const totalToolCalls = Object.values(toolCalls).reduce((a, b) => a + b, 0)
  const primaryModel = modelArr.find(m => m.includes('opus')) || modelArr[0] || 'unknown'

  // virtualPath format: "{projectSlug}/{filename}.jsonl"
  const pathParts = virtualPath.split('/')
  const projectSlug = pathParts[0] ?? ''
  const fileBasename = (pathParts[1] ?? '').replace('.jsonl', '')

  return {
    id: sessionId || fileBasename,
    source: 'code',
    projectSlug,
    projectPath: cwd || slugToDisplayPath(projectSlug),
    filePath: virtualPath,
    startTime: startTime || new Date(0).toISOString(),
    endTime: endTime || new Date(0).toISOString(),
    durationMs,
    messageCount: userMessages + assistantMessages,
    userMessages,
    assistantMessages,
    userTurns,
    turns: userTurns,
    inputTokens,
    outputTokens,
    models: modelArr,
    primaryModel,
    toolCalls,
    totalToolCalls,
    entrypoint,
    gitBranch,
    isSubagent: virtualPath.includes('/subagents/'),
    firstUserMessage,
    compactions,
    compactionPreTokens,
  }
}

export async function getAllSessions(claudeHandle: FileSystemDirectoryHandle): Promise<SessionMeta[]> {
  const sessions: SessionMeta[] = []
  const projectsDir = await getSubDir(claudeHandle, 'projects')
  if (!projectsDir) return sessions

  const projectSlugs = await listDirs(projectsDir)

  for (const slug of projectSlugs) {
    const projectDir = await getSubDir(projectsDir, slug)
    if (!projectDir) continue

    const files = await listFiles(projectDir, '.jsonl')
    for (const file of files) {
      const raw = await readTextFile(projectDir, file)
      if (!raw) continue
      const virtualPath = `${slug}/${file}`
      const meta = parseSessionText(raw, virtualPath)
      if (meta) sessions.push(meta)
    }
  }

  return sessions.sort(
    (a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime()
  )
}

export async function getActiveSessions(
  claudeHandle: FileSystemDirectoryHandle
): Promise<ActiveSessionInfo[]> {
  const sessions: ActiveSessionInfo[] = []
  const sessionsDir = await getSubDir(claudeHandle, 'sessions')
  if (!sessionsDir) return sessions

  const files = await listFiles(sessionsDir, '.json')
  for (const file of files) {
    const raw = await readTextFile(sessionsDir, file)
    if (!raw) continue
    try { sessions.push(JSON.parse(raw) as ActiveSessionInfo) } catch { /* skip */ }
  }
  return sessions
}

export async function getSessionDetail(
  claudeHandle: FileSystemDirectoryHandle,
  session: SessionMeta
): Promise<SessionDetail | null> {
  const projectsDir = await getSubDir(claudeHandle, 'projects')
  if (!projectsDir) return null

  const pathParts = session.filePath.split('/')
  const projectSlug = pathParts[0]
  const fileName = pathParts[1] ?? `${session.id}.jsonl`

  const projectDir = await getSubDir(projectsDir, projectSlug)
  if (!projectDir) return null

  const raw = await readTextFile(projectDir, fileName)
  if (!raw) return null

  const entries: SessionEntry[] = []
  for (const line of raw.split('\n')) {
    if (!line.trim()) continue
    try {
      const entry = JSON.parse(line) as SessionEntry
      if (entry.type === 'user' || entry.type === 'assistant') entries.push(entry)
    } catch { /* skip */ }
  }

  return { meta: session, entries }
}

// ── Derived stats (pure computation, same logic as server version) ─────────────

function buildDailyStats(sessions: SessionMeta[], days = 60): DayStats[] {
  const statsMap = new Map<string, DayStats>()
  const now = new Date()
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now)
    d.setDate(d.getDate() - i)
    const dateStr = d.toISOString().split('T')[0]
    statsMap.set(dateStr, { date: dateStr, count: 0, inputTokens: 0, outputTokens: 0 })
  }
  for (const s of sessions) {
    const dateStr = s.startTime.split('T')[0]
    if (!statsMap.has(dateStr)) continue
    const ex = statsMap.get(dateStr)!
    statsMap.set(dateStr, {
      date: dateStr,
      count: ex.count + 1,
      inputTokens: ex.inputTokens + s.inputTokens,
      outputTokens: ex.outputTokens + s.outputTokens,
    })
  }
  return Array.from(statsMap.values())
}

function buildProjectStats(sessions: SessionMeta[]): ProjectStats[] {
  const map = new Map<string, ProjectStats>()
  for (const s of sessions) {
    const ex = map.get(s.projectSlug)
    if (ex) {
      ex.sessions++
      ex.inputTokens += s.inputTokens
      ex.outputTokens += s.outputTokens
      ex.totalToolCalls += s.totalToolCalls
      if (s.startTime > ex.lastActive) ex.lastActive = s.startTime
    } else {
      map.set(s.projectSlug, {
        slug: s.projectSlug,
        displayPath: s.projectPath,
        sessions: 1,
        inputTokens: s.inputTokens,
        outputTokens: s.outputTokens,
        totalToolCalls: s.totalToolCalls,
        lastActive: s.startTime,
      })
    }
  }
  return Array.from(map.values()).sort((a, b) => b.sessions - a.sessions)
}

function buildToolUsage(sessions: SessionMeta[]): Array<{ name: string; count: number }> {
  const tm = new Map<string, number>()
  for (const s of sessions)
    for (const [n, c] of Object.entries(s.toolCalls))
      tm.set(n, (tm.get(n) || 0) + c)
  return Array.from(tm.entries()).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count)
}

function buildModelBreakdown(
  sessions: SessionMeta[]
): Array<{ model: string; sessions: number; outputTokens: number }> {
  const map = new Map<string, { sessions: number; outputTokens: number }>()
  for (const s of sessions) {
    const model = s.primaryModel || 'unknown'
    const ex = map.get(model) || { sessions: 0, outputTokens: 0 }
    map.set(model, { sessions: ex.sessions + 1, outputTokens: ex.outputTokens + s.outputTokens })
  }
  return Array.from(map.entries()).map(([model, st]) => ({ model, ...st })).sort((a, b) => b.sessions - a.sessions)
}

export function buildOverviewData(sessions: SessionMeta[], activeSessions: ActiveSessionInfo[]): OverviewData {
  return {
    totalSessions: sessions.length,
    totalProjects: new Set(sessions.map(s => s.projectSlug)).size,
    totalInputTokens: sessions.reduce((s, x) => s + x.inputTokens, 0),
    totalOutputTokens: sessions.reduce((s, x) => s + x.outputTokens, 0),
    totalToolCalls: sessions.reduce((s, x) => s + x.totalToolCalls, 0),
    activeSessions,
    dailyStats: buildDailyStats(sessions, 30),
    topProjects: buildProjectStats(sessions).slice(0, 10),
    toolUsage: buildToolUsage(sessions).slice(0, 15),
    modelBreakdown: buildModelBreakdown(sessions),
    recentSessions: sessions.slice(0, 10),
  }
}

export function buildAnalyticsData(sessions: SessionMeta[]): AnalyticsData {
  const hourlyMap = new Map<number, number>()
  for (let h = 0; h < 24; h++) hourlyMap.set(h, 0)
  for (const s of sessions) {
    const hour = new Date(s.startTime).getHours()
    hourlyMap.set(hour, (hourlyMap.get(hour) || 0) + 1)
  }
  const entrypointMap = new Map<string, number>()
  for (const s of sessions) {
    const ep = s.entrypoint || 'unknown'
    entrypointMap.set(ep, (entrypointMap.get(ep) || 0) + 1)
  }
  return {
    dailyStats: buildDailyStats(sessions, 60),
    toolUsage: buildToolUsage(sessions),
    modelBreakdown: buildModelBreakdown(sessions),
    topProjects: buildProjectStats(sessions),
    hourlyActivity: Array.from(hourlyMap.entries()).map(([hour, count]) => ({ hour, count })),
    entrypointBreakdown: Array.from(entrypointMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count),
  }
}

function parseMcpToolName(name: string): { server: string; toolName: string } {
  const parts = name.split('__')
  return { server: parts[1] || 'unknown', toolName: parts.slice(2).join('__') || name }
}

function formatServerName(server: string): string {
  return server.replace(/-/g, ' ').replace(/_/g, ' ').split(' ')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
}

export function buildToolsData(sessions: SessionMeta[]): ToolsData {
  const toolAgg = new Map<string, {
    calls: number; sessions: Set<string>; projects: Set<string>; callsByDay: Map<string, number>
  }>()

  for (const s of sessions) {
    const date = s.startTime.split('T')[0]
    for (const [toolName, count] of Object.entries(s.toolCalls)) {
      if (!toolAgg.has(toolName)) {
        toolAgg.set(toolName, { calls: 0, sessions: new Set(), projects: new Set(), callsByDay: new Map() })
      }
      const agg = toolAgg.get(toolName)!
      agg.calls += count
      agg.sessions.add(s.id)
      agg.projects.add(s.projectSlug)
      agg.callsByDay.set(date, (agg.callsByDay.get(date) || 0) + count)
    }
  }

  const now = new Date()
  const last30 = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(now)
    d.setDate(d.getDate() - (29 - i))
    return d.toISOString().split('T')[0]
  })

  const allToolStats: ToolStats[] = []
  for (const [name, agg] of toolAgg.entries()) {
    const isMcp = name.startsWith('mcp__')
    const { server, toolName: mcpToolName } = isMcp ? parseMcpToolName(name) : { server: '', toolName: name }
    allToolStats.push({
      name,
      displayName: isMcp ? mcpToolName : name,
      totalCalls: agg.calls,
      sessionCount: agg.sessions.size,
      projectCount: agg.projects.size,
      isMcp,
      mcpServer: isMcp ? server : undefined,
      mcpToolName: isMcp ? mcpToolName : undefined,
      callsByDay: last30.map(date => ({ date, count: agg.callsByDay.get(date) || 0 })),
    })
  }
  allToolStats.sort((a, b) => b.totalCalls - a.totalCalls)

  const nativeTools = allToolStats.filter(t => !t.isMcp)
  const mcpTools = allToolStats.filter(t => t.isMcp)

  const serverMap = new Map<string, { calls: number; tools: ToolStats[] }>()
  for (const tool of mcpTools) {
    const server = tool.mcpServer || 'unknown'
    if (!serverMap.has(server)) serverMap.set(server, { calls: 0, tools: [] })
    const s = serverMap.get(server)!
    s.calls += tool.totalCalls
    s.tools.push(tool)
  }

  const mcpServers: McpServerStats[] = Array.from(serverMap.entries())
    .map(([server, s]) => ({
      server,
      displayName: formatServerName(server),
      totalCalls: s.calls,
      sessionCount: Math.max(...s.tools.map(t => t.sessionCount)),
      tools: s.tools.sort((a, b) => b.totalCalls - a.totalCalls),
    }))
    .sort((a, b) => b.totalCalls - a.totalCalls)

  const totalNativeCalls = nativeTools.reduce((s, t) => s + t.totalCalls, 0)
  const totalMcpCalls = mcpTools.reduce((s, t) => s + t.totalCalls, 0)

  return {
    nativeTools,
    mcpServers,
    totalCalls: totalNativeCalls + totalMcpCalls,
    totalNativeCalls,
    totalMcpCalls,
    uniqueNativeTools: nativeTools.length,
    uniqueMcpServers: mcpServers.length,
    topTool: allToolStats[0]?.name || '—',
  }
}

export function buildCommandsData(sessions: SessionMeta[]): ShellCommandsData {
  const patternMap: Record<string, {
    baseCmd: string; subCmd: string | null; category: string
    toolName: string; count: number; sessions: Set<string>; exampleArgs: string
  }> = {}
  const toolTotals: Record<string, number> = {}

  for (const session of sessions) {
    for (const [toolName, count] of Object.entries(session.toolCalls)) {
      if (toolName !== 'Bash') continue
      toolTotals[toolName] = (toolTotals[toolName] ?? 0) + count
    }
  }

  // Re-parse assistant entries from session data to extract actual command strings
  // (sessions only have toolCall counts, not the actual commands)
  // We collect them when building sessions — but for commands, we need to re-parse the raw files.
  // Instead, use the tool count data that's available and note commands aren't extractable from SessionMeta alone.
  // The full commands page re-parses from the handle separately.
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

/**
 * Merge two ShellCommandsData sets (e.g. Code + Cowork) into one.
 * Patterns sharing (toolName, baseCmd, subCmd) are summed; aggregates recomputed.
 */
export function mergeCommands(
  a: ShellCommandsData | null | undefined,
  b: ShellCommandsData | null | undefined,
): ShellCommandsData | null {
  if (!a && !b) return null
  if (!a) return b!
  if (!b) return a

  const patternMap = new Map<string, ShellCommandPattern>()
  for (const p of [...a.patterns, ...b.patterns]) {
    const key = `${p.toolName}::${p.baseCmd}::${p.subCmd ?? ''}`
    const ex = patternMap.get(key)
    if (ex) {
      ex.count += p.count
      ex.sessionCount += p.sessionCount
      if (!ex.exampleArgs && p.exampleArgs) ex.exampleArgs = p.exampleArgs
    } else {
      patternMap.set(key, { ...p })
    }
  }

  const patterns = Array.from(patternMap.values()).sort((x, y) => y.count - x.count)
  const totalCommands = patterns.reduce((s, p) => s + p.count, 0)
  const uniqueBaseCommands = new Set(patterns.map(p => p.baseCmd)).size

  const catMap = new Map<string, { count: number; cmds: Set<string> }>()
  for (const p of patterns) {
    if (!catMap.has(p.category)) catMap.set(p.category, { count: 0, cmds: new Set() })
    const c = catMap.get(p.category)!
    c.count += p.count
    c.cmds.add(p.baseCmd)
  }
  const categories: ShellCommandCategory[] = Array.from(catMap.entries())
    .map(([name, v]) => ({ name, count: v.count, commands: v.cmds.size }))
    .sort((x, y) => y.count - x.count)

  const toolMap = new Map<string, number>()
  for (const t of [...a.toolBreakdown, ...b.toolBreakdown]) {
    toolMap.set(t.tool, (toolMap.get(t.tool) ?? 0) + t.count)
  }
  const toolBreakdown = Array.from(toolMap.entries())
    .map(([tool, count]) => ({ tool, count }))
    .sort((x, y) => y.count - x.count)

  return { totalCommands, uniqueBaseCommands, categories, patterns, toolBreakdown }
}

/** Full commands scan — reads every JSONL to extract Bash command strings. */
export async function buildCommandsDataFull(
  claudeHandle: FileSystemDirectoryHandle
): Promise<ShellCommandsData> {
  const projectsDir = await getSubDir(claudeHandle, 'projects')
  if (!projectsDir) return { totalCommands: 0, uniqueBaseCommands: 0, categories: [], patterns: [], toolBreakdown: [] }

  const patternMap: Record<string, {
    baseCmd: string; subCmd: string | null; category: string
    toolName: string; count: number; sessions: Set<string>; exampleArgs: string
  }> = {}
  const toolTotals: Record<string, number> = {}
  const projectSlugs = await listDirs(projectsDir)

  for (const slug of projectSlugs) {
    const projectDir = await getSubDir(projectsDir, slug)
    if (!projectDir) continue
    const files = await listFiles(projectDir, '.jsonl')
    for (const file of files) {
      const sessionId = file.replace('.jsonl', '')
      const raw = await readTextFile(projectDir, file)
      if (!raw) continue

      for (const line of raw.split('\n')) {
        if (!line.trim()) continue
        let entry: SessionEntry
        try { entry = JSON.parse(line) } catch { continue }
        if (entry.type !== 'assistant' || !entry.message) continue
        if (!Array.isArray(entry.message.content)) continue

        for (const block of entry.message.content) {
          if (block.type !== 'tool_use' || block.name !== 'Bash') continue
          const input = block.input as Record<string, unknown> | undefined
          if (!input) continue
          let cmdStr = typeof input.command === 'string' ? input.command : null
          if (!cmdStr) continue
          if (cmdStr.includes('\n')) cmdStr = extractRepresentativeLine(cmdStr)

          const normalized = normalizeCommand(cmdStr)
          if (!normalized) continue

          toolTotals['Bash'] = (toolTotals['Bash'] ?? 0) + 1
          const key = `Bash::${normalized.baseCmd}::${normalized.subCmd ?? ''}`
          if (!patternMap[key]) {
            patternMap[key] = {
              baseCmd: normalized.baseCmd, subCmd: normalized.subCmd,
              category: normalized.category, toolName: 'Bash',
              count: 0, sessions: new Set(), exampleArgs: normalized.args,
            }
          }
          patternMap[key].count++
          patternMap[key].sessions.add(sessionId)
        }
      }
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
