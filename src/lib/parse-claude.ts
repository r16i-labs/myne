import fs from 'fs'
import path from 'path'
import os from 'os'
import { normalizeCommand, extractRepresentativeLine } from './cmd-patterns'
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
} from './types'

const CLAUDE_DIR = path.join(os.homedir(), '.claude')
const PROJECTS_DIR = path.join(CLAUDE_DIR, 'projects')
const SESSIONS_DIR = path.join(CLAUDE_DIR, 'sessions')

function safeReadDir(dir: string): string[] {
  try {
    return fs.readdirSync(dir)
  } catch {
    return []
  }
}

function safeReadFile(filePath: string): string {
  try {
    return fs.readFileSync(filePath, 'utf8')
  } catch {
    return ''
  }
}

function slugToDisplayPath(slug: string): string {
  // Slugs encode path separators as '-', so /Users/raviy/dev/foo -> -Users-raviy-dev-foo
  // We can't perfectly reverse it for paths with '-', but we do best effort
  return '/' + slug.replace(/^-/, '').replace(/-/g, '/')
}

export function parseSessionFile(filePath: string): SessionMeta | null {
  const raw = safeReadFile(filePath)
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
  let cacheCreationTokens = 0
  let cacheReadTokens = 0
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
    try {
      entry = JSON.parse(line)
    } catch {
      continue
    }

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
      const hasText = typeof content === 'string'
        || (Array.isArray(content) && content.some(b => b.type === 'text'))
      if (hasText) {
        userTurns++
        if (!firstUserMessage) {
          if (typeof content === 'string') {
            firstUserMessage = content.slice(0, 150)
          } else if (Array.isArray(content)) {
            const textBlock = content.find(b => b.type === 'text')
            if (textBlock?.text) firstUserMessage = textBlock.text.slice(0, 150)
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
        cacheCreationTokens += msg.usage.cache_creation_input_tokens || 0
        cacheReadTokens += msg.usage.cache_read_input_tokens || 0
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
  const primaryModel =
    modelArr.find(m => m.includes('opus')) || modelArr[0] || 'unknown'

  const parts = filePath.split(path.sep)
  const projectsIdx = parts.indexOf('projects')
  const projectSlug = projectsIdx >= 0 ? parts[projectsIdx + 1] : ''
  const fileBasename = path.basename(filePath, '.jsonl')

  return {
    id: sessionId || fileBasename,
    source: 'code',
    projectSlug,
    projectPath: cwd || slugToDisplayPath(projectSlug),
    filePath,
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
    cacheCreationTokens,
    cacheReadTokens,
    models: modelArr,
    primaryModel,
    toolCalls,
    totalToolCalls,
    entrypoint,
    gitBranch,
    isSubagent: filePath.includes(`${path.sep}subagents${path.sep}`),
    firstUserMessage,
    compactions,
    compactionPreTokens,
  }
}

export function getAllSessions(includeSubagents = false): SessionMeta[] {
  const sessions: SessionMeta[] = []
  const projectSlugs = safeReadDir(PROJECTS_DIR)

  for (const slug of projectSlugs) {
    if (slug.startsWith('.')) continue
    const projectDir = path.join(PROJECTS_DIR, slug)

    try {
      const stat = fs.statSync(projectDir)
      if (!stat.isDirectory()) continue
    } catch {
      continue
    }

    const files = safeReadDir(projectDir)
    for (const file of files) {
      if (!file.endsWith('.jsonl')) continue
      const filePath = path.join(projectDir, file)
      if (!includeSubagents && filePath.includes(`${path.sep}subagents${path.sep}`)) continue

      const meta = parseSessionFile(filePath)
      if (meta) sessions.push(meta)
    }

    // Include subagent directories if requested
    if (includeSubagents) {
      const subDirs = files.filter(f => {
        try {
          return fs.statSync(path.join(projectDir, f)).isDirectory()
        } catch {
          return false
        }
      })
      for (const subDir of subDirs) {
        const subagentsDir = path.join(projectDir, subDir, 'subagents')
        const agentFiles = safeReadDir(subagentsDir)
        for (const file of agentFiles) {
          if (!file.endsWith('.jsonl')) continue
          const meta = parseSessionFile(path.join(subagentsDir, file))
          if (meta) sessions.push(meta)
        }
      }
    }
  }

  return sessions.sort(
    (a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime()
  )
}

export function getActiveSessions(): ActiveSessionInfo[] {
  const sessions: ActiveSessionInfo[] = []
  const files = safeReadDir(SESSIONS_DIR)

  for (const file of files) {
    if (!file.endsWith('.json')) continue
    const raw = safeReadFile(path.join(SESSIONS_DIR, file))
    try {
      const data = JSON.parse(raw)
      sessions.push(data as ActiveSessionInfo)
    } catch {
      continue
    }
  }

  return sessions
}

export function findSessionFile(sessionId: string): string | null {
  const projectSlugs = safeReadDir(PROJECTS_DIR)

  for (const slug of projectSlugs) {
    if (slug.startsWith('.')) continue
    const projectDir = path.join(PROJECTS_DIR, slug)

    // Direct match: {sessionId}.jsonl
    const direct = path.join(projectDir, `${sessionId}.jsonl`)
    if (fs.existsSync(direct)) return direct

    // Search in subagent dirs
    try {
      const subdirs = fs.readdirSync(projectDir).filter(f => {
        try {
          return fs.statSync(path.join(projectDir, f)).isDirectory()
        } catch {
          return false
        }
      })
      for (const sub of subdirs) {
        const agentFile = path.join(projectDir, sub, 'subagents', `${sessionId}.jsonl`)
        if (fs.existsSync(agentFile)) return agentFile
        // Also search subagent files directly in subdir
        const directInSub = path.join(projectDir, sub, `${sessionId}.jsonl`)
        if (fs.existsSync(directInSub)) return directInSub
      }
    } catch {
      continue
    }
  }

  return null
}

export function getSessionDetail(sessionId: string): SessionDetail | null {
  const filePath = findSessionFile(sessionId)
  if (!filePath) return null

  const meta = parseSessionFile(filePath)
  if (!meta) return null

  const raw = safeReadFile(filePath)
  const entries: SessionEntry[] = []

  for (const line of raw.split('\n')) {
    if (!line.trim()) continue
    try {
      const entry = JSON.parse(line) as SessionEntry
      if (entry.type === 'user' || entry.type === 'assistant') {
        entries.push(entry)
      }
    } catch {
      continue
    }
  }

  return { meta, entries }
}

function buildDailyStats(sessions: SessionMeta[], days = 60): DayStats[] {
  const statsMap = new Map<string, DayStats>()

  // Pre-fill last N days
  const now = new Date()
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now)
    d.setDate(d.getDate() - i)
    const dateStr = d.toISOString().split('T')[0]
    statsMap.set(dateStr, {
      date: dateStr,
      count: 0,
      inputTokens: 0,
      outputTokens: 0,
      cacheCreationTokens: 0,
      cacheReadTokens: 0,
    })
  }

  for (const session of sessions) {
    const dateStr = session.startTime.split('T')[0]
    if (!statsMap.has(dateStr)) continue
    const existing = statsMap.get(dateStr)!
    statsMap.set(dateStr, {
      date: dateStr,
      count: existing.count + 1,
      inputTokens: existing.inputTokens + session.inputTokens,
      outputTokens: existing.outputTokens + session.outputTokens,
      cacheCreationTokens: existing.cacheCreationTokens + session.cacheCreationTokens,
      cacheReadTokens: existing.cacheReadTokens + session.cacheReadTokens,
    })
  }

  return Array.from(statsMap.values())
}

function buildProjectStats(sessions: SessionMeta[]): ProjectStats[] {
  const map = new Map<string, ProjectStats>()

  for (const session of sessions) {
    const existing = map.get(session.projectSlug)
    if (existing) {
      existing.sessions++
      existing.inputTokens += session.inputTokens
      existing.outputTokens += session.outputTokens
      existing.cacheCreationTokens += session.cacheCreationTokens
      existing.cacheReadTokens += session.cacheReadTokens
      existing.totalToolCalls += session.totalToolCalls
      if (session.startTime > existing.lastActive) {
        existing.lastActive = session.startTime
      }
    } else {
      map.set(session.projectSlug, {
        slug: session.projectSlug,
        displayPath: session.projectPath,
        sessions: 1,
        inputTokens: session.inputTokens,
        outputTokens: session.outputTokens,
        cacheCreationTokens: session.cacheCreationTokens,
        cacheReadTokens: session.cacheReadTokens,
        totalToolCalls: session.totalToolCalls,
        lastActive: session.startTime,
      })
    }
  }

  return Array.from(map.values()).sort((a, b) => b.sessions - a.sessions)
}

function buildToolUsage(sessions: SessionMeta[]): Array<{ name: string; count: number }> {
  const toolMap = new Map<string, number>()
  for (const session of sessions) {
    for (const [name, count] of Object.entries(session.toolCalls)) {
      toolMap.set(name, (toolMap.get(name) || 0) + count)
    }
  }
  return Array.from(toolMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
}

function buildModelBreakdown(
  sessions: SessionMeta[]
): Array<{ model: string; sessions: number; outputTokens: number }> {
  const map = new Map<string, { sessions: number; outputTokens: number }>()

  for (const session of sessions) {
    const model = session.primaryModel || 'unknown'
    const existing = map.get(model) || { sessions: 0, outputTokens: 0 }
    map.set(model, {
      sessions: existing.sessions + 1,
      outputTokens: existing.outputTokens + session.outputTokens,
    })
  }

  return Array.from(map.entries())
    .map(([model, stats]) => ({ model, ...stats }))
    .sort((a, b) => b.sessions - a.sessions)
}

export function getOverviewData(): OverviewData {
  const sessions = getAllSessions(false)
  const activeSessions = getActiveSessions()

  const totalInputTokens = sessions.reduce((s, x) => s + x.inputTokens, 0)
  const totalOutputTokens = sessions.reduce((s, x) => s + x.outputTokens, 0)
  const totalCacheCreationTokens = sessions.reduce((s, x) => s + x.cacheCreationTokens, 0)
  const totalCacheReadTokens = sessions.reduce((s, x) => s + x.cacheReadTokens, 0)
  const totalToolCalls = sessions.reduce((s, x) => s + x.totalToolCalls, 0)

  const projectSlugs = new Set(sessions.map(s => s.projectSlug))

  return {
    totalSessions: sessions.length,
    totalProjects: projectSlugs.size,
    totalInputTokens,
    totalOutputTokens,
    totalCacheCreationTokens,
    totalCacheReadTokens,
    totalToolCalls,
    activeSessions,
    dailyStats: buildDailyStats(sessions, 30),
    topProjects: buildProjectStats(sessions).slice(0, 10),
    toolUsage: buildToolUsage(sessions).slice(0, 15),
    modelBreakdown: buildModelBreakdown(sessions),
    recentSessions: sessions.slice(0, 10),
  }
}

export function getAnalyticsData(): AnalyticsData {
  const sessions = getAllSessions(false)

  const hourlyMap = new Map<number, number>()
  for (let h = 0; h < 24; h++) hourlyMap.set(h, 0)
  for (const session of sessions) {
    const hour = new Date(session.startTime).getHours()
    hourlyMap.set(hour, (hourlyMap.get(hour) || 0) + 1)
  }

  const entrypointMap = new Map<string, number>()
  for (const session of sessions) {
    const ep = session.entrypoint || 'unknown'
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
  // Pattern: mcp__<server>__<tool>
  const parts = name.split('__')
  return {
    server: parts[1] || 'unknown',
    toolName: parts.slice(2).join('__') || name,
  }
}

function formatServerName(server: string): string {
  return server
    .replace(/-/g, ' ')
    .replace(/_/g, ' ')
    .split(' ')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}

export function getToolsData(): ToolsData {
  const sessions = getAllSessions(false)

  // Per-tool aggregation: calls, sessions, projects, calls by day
  const toolAgg = new Map<string, {
    calls: number
    sessions: Set<string>
    projects: Set<string>
    callsByDay: Map<string, number>
  }>()

  for (const session of sessions) {
    const date = session.startTime.split('T')[0]
    for (const [toolName, count] of Object.entries(session.toolCalls)) {
      if (!toolAgg.has(toolName)) {
        toolAgg.set(toolName, { calls: 0, sessions: new Set(), projects: new Set(), callsByDay: new Map() })
      }
      const agg = toolAgg.get(toolName)!
      agg.calls += count
      agg.sessions.add(session.id)
      agg.projects.add(session.projectSlug)
      agg.callsByDay.set(date, (agg.callsByDay.get(date) || 0) + count)
    }
  }

  // Fill last-30-day time series for each tool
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

  // Group MCP tools by server
  const serverMap = new Map<string, { calls: number; sessions: Set<string>; tools: ToolStats[] }>()
  for (const tool of mcpTools) {
    const server = tool.mcpServer || 'unknown'
    if (!serverMap.has(server)) {
      serverMap.set(server, { calls: 0, sessions: new Set(), tools: [] })
    }
    const s = serverMap.get(server)!
    s.calls += tool.totalCalls
    s.tools.push(tool)
    // Approximate: count sessions via tool's sessionCount (may double-count, acceptable)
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

// ── Bash command aggregation ──────────────────────────────────────────────────

export function getClaudeBashPatterns(): ShellCommandsData {
  const projectDirs = safeReadDir(PROJECTS_DIR)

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

  for (const projectSlug of projectDirs) {
    const projectPath = path.join(PROJECTS_DIR, projectSlug)
    let files: string[]
    try {
      files = fs.readdirSync(projectPath).filter(f => f.endsWith('.jsonl'))
    } catch {
      continue
    }

    for (const file of files) {
      const filePath = path.join(projectPath, file)
      const sessionId = path.basename(file, '.jsonl')
      const raw = safeReadFile(filePath)
      if (!raw) continue

      for (const line of raw.split('\n')) {
        if (!line.trim()) continue
        let entry: SessionEntry
        try {
          entry = JSON.parse(line)
        } catch {
          continue
        }

        if (entry.type !== 'assistant' || !entry.message) continue
        const content = entry.message.content
        if (!Array.isArray(content)) continue

        for (const block of content) {
          if (block.type !== 'tool_use') continue
          // Only Bash tool — the one shell execution tool in Claude Code
          if (block.name !== 'Bash') continue

          const input = block.input as Record<string, unknown> | undefined
          if (!input) continue

          let cmdStr = typeof input.command === 'string' ? input.command : null
          if (!cmdStr) continue

          // For multiline commands, extract the first meaningful line
          if (cmdStr.includes('\n')) {
            cmdStr = extractRepresentativeLine(cmdStr)
          }

          const normalized = normalizeCommand(cmdStr)
          if (!normalized) continue

          const toolName = 'Bash'
          toolTotals[toolName] = (toolTotals[toolName] ?? 0) + 1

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
          patternMap[key].sessions.add(sessionId)
        }
      }
    }
  }

  const patterns: ShellCommandPattern[] = Object.values(patternMap)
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
  const categories: ShellCommandCategory[] = Object.entries(catMap)
    .map(([name, v]) => ({ name, count: v.count, commands: v.cmds.size }))
    .sort((a, b) => b.count - a.count)

  const toolBreakdown = Object.entries(toolTotals)
    .map(([tool, count]) => ({ tool, count }))
    .sort((a, b) => b.count - a.count)

  return { totalCommands, uniqueBaseCommands, categories, patterns, toolBreakdown }
}
