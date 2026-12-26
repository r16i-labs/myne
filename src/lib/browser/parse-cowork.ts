/**
 * Browser-compatible Claude Cowork ("local agent mode") data parser.
 *
 * Cowork stores data under (local-agent-mode-sessions):
 *   <root>/<WORKSPACE_UUID>/<SESSION_UUID>/
 *     ├── spaces.json                ← Space names → folder paths
 *     ├── local_<UUID>.json          ← per-conversation metadata sidecar
 *     └── local_<UUID>/audit.jsonl   ← conversation history (JSONL)
 *
 * The audit.jsonl format mirrors Claude Code's session JSONL (same
 * message.{model,content[],usage} wrapper and tool_use blocks). The main
 * differences: timestamps live in `_audit_timestamp`, there is no per-line
 * gitBranch, and session title/cwd/model live in the sidecar JSON.
 */

import { normalizeCommand, extractRepresentativeLine } from './cmd-patterns'
import { type Dir, getSubDir, listEntries, listFiles, listDirs, readTextFile, sessionCache, skipUnreadableFolder } from './fs-access'
import { scheduledTaskName, activeTimer } from './parse-claude'
import type { SessionMeta, SessionDetail, SessionEntry, ShellCommandsData, ShellCommandPattern, ShellCommandCategory } from '../types'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AuditLine = Record<string, any>

interface CoworkMeta {
  sessionId?: string
  cliSessionId?: string
  title?: string
  initialMessage?: string
  cwd?: string
  userSelectedFolders?: string[]
  createdAt?: number
  lastActivityAt?: number
  model?: string
}

/** A bash-like tool whose input carries a shell command string. */
function isBashLikeTool(name: string): boolean {
  return name === 'Bash' || /__(bash|shell|exec)/i.test(name)
}

function msToIso(ms?: number): string {
  return ms && ms > 0 ? new Date(ms).toISOString() : ''
}

function parseAudit(auditRaw: string) {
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
  let firstUserText = ''
  const active = activeTimer()

  for (const line of auditRaw.split('\n')) {
    if (!line.trim()) continue
    let entry: AuditLine
    try { entry = JSON.parse(line) } catch { continue }
    let isPrompt = false

    const ts: string | undefined = entry._audit_timestamp || entry.timestamp
    if (ts) {
      if (!startTime) startTime = ts
      endTime = ts
    }

    if (entry.type === 'user') {
      userMessages++
      const content = entry.message?.content
      const hasText =
        typeof content === 'string' ||
        (Array.isArray(content) && content.some((b: AuditLine) => b.type === 'text'))
      if (hasText) {
        isPrompt = true
        userTurns++
        if (!firstUserText) {
          if (typeof content === 'string') firstUserText = content.slice(0, 150)
          else if (Array.isArray(content)) {
            const tb = content.find((b: AuditLine) => b.type === 'text')
            if (tb?.text) firstUserText = String(tb.text).slice(0, 150)
          }
        }
      }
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

    if (ts && entry.message?.model !== '<synthetic>') active.tick(Date.parse(ts), isPrompt)
  }

  return {
    startTime, endTime, userMessages, assistantMessages, userTurns, inputTokens, outputTokens,
    cacheCreationTokens, cacheReadTokens, models: Array.from(models), toolCalls, firstUserText, activeMs: active.ms,
  }
}

function buildCoworkSessionMeta(
  audit: ReturnType<typeof parseAudit>,
  meta: CoworkMeta,
  spaceMap: Map<string, string>,
  convId: string,
  virtualPath: string,
): SessionMeta {
  let { startTime, endTime } = audit
  const { userMessages, assistantMessages, userTurns, inputTokens, outputTokens,
    cacheCreationTokens, cacheReadTokens, models, toolCalls, firstUserText, activeMs } = audit

  // Fall back to sidecar timestamps when the JSONL has none.
  if (!startTime) startTime = msToIso(meta.createdAt)
  if (!endTime) endTime = msToIso(meta.lastActivityAt) || startTime

  const durationMs =
    startTime && endTime ? new Date(endTime).getTime() - new Date(startTime).getTime() : 0

  const modelArr = [...models]
  if (meta.model && modelArr.length === 0) modelArr.push(meta.model)
  const totalToolCalls = Object.values(toolCalls).reduce((a, b) => a + b, 0)
  const primaryModel = modelArr.find(m => m.includes('opus')) || modelArr[0] || meta.model || 'unknown'

  // Group by Space when available, else by the selected folder / cwd.
  const folder = meta.userSelectedFolders?.[0] || meta.cwd || ''
  const spaceName = folder ? spaceMap.get(folder) : undefined
  const groupKey = spaceName || folder || 'Cowork'
  const automationName = scheduledTaskName(firstUserText)
  const title = meta.title || automationName || meta.initialMessage || firstUserText || ''

  return {
    id: convId,
    source: 'cowork',
    // Prefix to avoid colliding with Claude Code slugs (which start with '-').
    projectSlug: `cowork:${groupKey}`,
    projectPath: spaceName || folder || 'Cowork',
    filePath: virtualPath,
    startTime: startTime || new Date(0).toISOString(),
    endTime: endTime || new Date(0).toISOString(),
    durationMs: durationMs > 0 ? durationMs : 0,
    activeMs,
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
    entrypoint: 'cowork',
    gitBranch: '',
    isSubagent: false,
    origin: automationName !== null ? 'scheduled' : 'interactive',
    automationName: automationName ?? undefined,
    firstUserMessage: title,
    compactions: 0,
    compactionPreTokens: [],
    title,
    spaceName,
  }
}

/** Build folder-path → Space-name map from a session dir's spaces.json. */
async function loadSpaceMap(sessDir: Dir): Promise<Map<string, string>> {
  const map = new Map<string, string>()
  const raw = await readTextFile(sessDir, 'spaces.json')
  if (!raw) return map
  try {
    const parsed = JSON.parse(raw) as { spaces?: Array<{ name?: string; folders?: Array<{ path?: string }> }> }
    for (const space of parsed.spaces ?? []) {
      if (!space.name) continue
      for (const f of space.folders ?? []) {
        if (f.path) map.set(f.path, space.name)
      }
    }
  } catch { /* ignore malformed */ }
  return map
}

export async function getAllCoworkSessions(rootHandle: Dir): Promise<SessionMeta[]> {
  const sessions: SessionMeta[] = []
  // Bump the cache version when parseAudit changes.
  const cache = await sessionCache<ReturnType<typeof parseAudit> | null>(rootHandle.root, 1)
  const workspaces = await listDirs(rootHandle)

  for (const ws of workspaces) {
    const wsDir = getSubDir(rootHandle, ws)
    const sessionDirs = await listDirs(wsDir).catch(skipUnreadableFolder)

    for (const sess of sessionDirs) {
      const sessDir = getSubDir(wsDir, sess)

      const spaceMap = await loadSpaceMap(sessDir)
      const sidecars = await listFiles(sessDir, '.json').catch(skipUnreadableFolder)

      for (const file of sidecars) {
        if (!file.startsWith('local_')) continue
        const convId = file.replace(/\.json$/, '')
        const dir = getSubDir(sessDir, convId)
        const entries = await listEntries(dir).catch(skipUnreadableFolder)
        const entry = entries.find(e => e.kind === 'file' && e.name === 'audit.jsonl')
        if (!entry) continue
        const virtualPath = `${ws}/${sess}/${convId}/audit.jsonl`
        const audit = await cache.read(virtualPath, entry, async () => {
          const raw = await readTextFile(dir, entry.name)
          return raw === null ? undefined : raw ? parseAudit(raw) : null
        })
        if (!audit) continue

        let meta: CoworkMeta = {}
        const metaRaw = await readTextFile(sessDir, file)
        if (metaRaw) {
          try { meta = JSON.parse(metaRaw) as CoworkMeta } catch { /* keep empty */ }
        }

        sessions.push(buildCoworkSessionMeta(audit, meta, spaceMap, convId, virtualPath))
      }
    }
  }

  await cache.save()
  return sessions.sort(
    (a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime()
  )
}

export async function getCoworkSessionDetail(
  rootHandle: Dir,
  session: SessionMeta
): Promise<SessionDetail | null> {
  // virtualPath: "<ws>/<sess>/<convId>/audit.jsonl"
  const segments = session.filePath.split('/')
  const raw = await readTextFile(rootHandle, ...segments)
  if (!raw) return null

  const entries: SessionEntry[] = []
  for (const line of raw.split('\n')) {
    if (!line.trim()) continue
    try {
      const entry = JSON.parse(line) as AuditLine
      if (entry.type !== 'user' && entry.type !== 'assistant') continue
      // Normalize Cowork's `_audit_timestamp` onto the `timestamp` field ConversationView reads.
      if (!entry.timestamp && entry._audit_timestamp) entry.timestamp = entry._audit_timestamp
      entries.push(entry as SessionEntry)
    } catch { /* skip */ }
  }

  return { meta: session, entries }
}

/** Full commands scan — reads every Cowork audit.jsonl to extract shell command strings. */
export async function buildCoworkCommandsFull(
  rootHandle: Dir
): Promise<ShellCommandsData> {
  const empty: ShellCommandsData = { totalCommands: 0, uniqueBaseCommands: 0, categories: [], patterns: [], toolBreakdown: [] }

  const patternMap: Record<string, {
    baseCmd: string; subCmd: string | null; category: string
    toolName: string; count: number; sessions: Set<string>; exampleArgs: string
  }> = {}
  const toolTotals: Record<string, number> = {}

  const workspaces = await listDirs(rootHandle)
  for (const ws of workspaces) {
    const wsDir = getSubDir(rootHandle, ws)
    const sessionDirs = await listDirs(wsDir).catch(skipUnreadableFolder)

    for (const sess of sessionDirs) {
      const sessDir = getSubDir(wsDir, sess)
      const sidecars = await listFiles(sessDir, '.json').catch(skipUnreadableFolder)

      for (const file of sidecars) {
        if (!file.startsWith('local_')) continue
        const convId = file.replace(/\.json$/, '')
        const raw = await readTextFile(sessDir, convId, 'audit.jsonl')
        if (!raw) continue

        for (const line of raw.split('\n')) {
          if (!line.trim()) continue
          let entry: AuditLine
          try { entry = JSON.parse(line) } catch { continue }
          if (entry.type !== 'assistant' || !Array.isArray(entry.message?.content)) continue

          for (const block of entry.message.content) {
            if (block.type !== 'tool_use' || !block.name || !isBashLikeTool(block.name)) continue
            const input = block.input as Record<string, unknown> | undefined
            let cmdStr = input && typeof input.command === 'string' ? input.command : null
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
            patternMap[key].sessions.add(convId)
          }
        }
      }
    }
  }

  const patterns: ShellCommandPattern[] = Object.values(patternMap)
    .map(p => ({ baseCmd: p.baseCmd, subCmd: p.subCmd, category: p.category, toolName: p.toolName, count: p.count, sessionCount: p.sessions.size, exampleArgs: p.exampleArgs }))
    .sort((a, b) => b.count - a.count)

  if (patterns.length === 0) return empty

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
