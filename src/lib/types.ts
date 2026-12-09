export interface ContentBlock {
  type: 'text' | 'thinking' | 'tool_use' | 'tool_result' | 'image'
  text?: string
  thinking?: string
  name?: string
  id?: string
  input?: Record<string, unknown>
  tool_use_id?: string
  content?: ContentBlock[] | string
  is_error?: boolean
  signature?: string
  source?: unknown
}

export interface MessageUsage {
  input_tokens: number
  output_tokens: number
  cache_creation_input_tokens?: number
  cache_read_input_tokens?: number
}

export interface MessageData {
  id?: string
  type?: string
  role: 'user' | 'assistant'
  model?: string
  content: ContentBlock[] | string
  usage?: MessageUsage
  stop_reason?: string
  stop_sequence?: string | null
  stop_details?: unknown
}

export interface SessionEntry {
  type: 'user' | 'assistant' | 'system' | 'last-prompt' | 'queue-operation'
  uuid?: string
  timestamp?: string
  sessionId?: string
  parentUuid?: string
  isSidechain?: boolean
  /** Injected by Claude Code rather than typed (skill text, subagent reports, …) */
  isMeta?: boolean
  /** Who sent a user message: 'human', 'peer' (another agent), 'task-notification', … */
  origin?: { kind?: string }
  message?: MessageData
  requestId?: string
  entrypoint?: string
  cwd?: string
  gitBranch?: string
  version?: string
  userType?: string
  // queue-operation fields
  operation?: string
  content?: string
  // compaction fields
  subtype?: string
  isCompactSummary?: boolean
  compactMetadata?: { trigger: string; preTokens: number }
}

/**
 * Who started a session. Anything but 'interactive' is an automation:
 * scheduled tasks, headless runs (`claude -p`, Agent SDK, `codex exec`).
 * 'subagent' marks Codex threads only: a Claude subagent has the origin of
 * the session that launched it (see SessionMeta.isSubagent).
 */
export type SessionOrigin = 'interactive' | 'scheduled' | 'headless' | 'subagent'

export interface SessionMeta {
  id: string
  /** Which Claude surface produced this session. Defaults to 'code'. */
  source: 'code' | 'cowork'
  projectSlug: string
  projectPath: string
  filePath: string
  startTime: string
  endTime: string
  durationMs: number
  /** Agent working time: capped gaps between events, excluding the wait before each prompt */
  activeMs: number
  messageCount: number
  userMessages: number
  assistantMessages: number
  userTurns: number
  turns: number
  inputTokens: number
  outputTokens: number
  cacheCreationTokens: number
  cacheReadTokens: number
  models: string[]
  primaryModel: string
  toolCalls: Record<string, number>
  totalToolCalls: number
  entrypoint: string
  gitBranch: string
  isSubagent: boolean
  /**
   * Subagents launched by this session, oldest first. Their tokens, tool calls
   * and models are already included in this session's own figures.
   */
  subagents?: SessionMeta[]
  origin: SessionOrigin
  /** Scheduled tasks only: the task's name */
  automationName?: string
  firstUserMessage: string
  compactions: number
  compactionPreTokens: number[]
  /** Cowork only: conversation title from sidecar metadata. */
  title?: string
  /** Cowork only: Space name this conversation belongs to. */
  spaceName?: string
}

export interface ActiveSessionInfo {
  pid: number
  sessionId: string
  cwd: string
  startedAt: number
  kind: string
  entrypoint: string
}

export interface DayStats {
  date: string
  count: number
  inputTokens: number
  outputTokens: number
  cacheCreationTokens: number
  cacheReadTokens: number
}

export interface ProjectStats {
  slug: string
  displayPath: string
  sessions: number
  inputTokens: number
  outputTokens: number
  cacheCreationTokens: number
  cacheReadTokens: number
  totalToolCalls: number
  lastActive: string
}

export interface ToolStats {
  name: string
  displayName: string
  totalCalls: number
  sessionCount: number
  projectCount: number
  isMcp: boolean
  mcpServer?: string
  mcpToolName?: string
  callsByDay: Array<{ date: string; count: number }>
}

export interface McpServerStats {
  server: string
  displayName: string
  totalCalls: number
  sessionCount: number
  tools: ToolStats[]
}

export interface ToolsData {
  nativeTools: ToolStats[]
  mcpServers: McpServerStats[]
  totalCalls: number
  totalNativeCalls: number
  totalMcpCalls: number
  uniqueNativeTools: number
  uniqueMcpServers: number
  topTool: string
}

export interface OverviewData {
  totalSessions: number
  totalProjects: number
  totalInputTokens: number
  totalOutputTokens: number
  totalCacheCreationTokens: number
  totalCacheReadTokens: number
  totalToolCalls: number
  activeSessions: ActiveSessionInfo[]
  dailyStats: DayStats[]
  topProjects: ProjectStats[]
  toolUsage: Array<{ name: string; count: number }>
  modelBreakdown: Array<{ model: string; sessions: number; outputTokens: number }>
  recentSessions: SessionMeta[]
}

export interface SessionDetail {
  meta: SessionMeta
  entries: SessionEntry[]
}

// ── Conversation content search (shared by Claude + Codex) ──────────────────────

export interface SessionSearchSnippet {
  role: 'user' | 'assistant'
  /** Text window around the match, with surrounding context trimmed. */
  snippet: string
}

export interface SessionSearchResult {
  /** Total number of match occurrences across the session. */
  count: number
  snippets: SessionSearchSnippet[]
}

export interface AnalyticsData {
  dailyStats: DayStats[]
  toolUsage: Array<{ name: string; count: number }>
  modelBreakdown: Array<{ model: string; sessions: number; outputTokens: number }>
  topProjects: ProjectStats[]
  hourlyActivity: Array<{ hour: number; count: number }>
  entrypointBreakdown: Array<{ name: string; count: number }>
}

// ── Codex types ───────────────────────────────────────────────────────────────

export interface CodexSession {
  id: string
  createdAt: number
  updatedAt: number
  cwd: string
  projectName: string
  title: string
  model: string
  tokensUsed: number
  firstUserMessage: string
  gitBranch: string | null
  gitOriginUrl: string | null
  approvalMode: string
  archived: boolean
  durationMs: number
  userTurns: number
  totalToolCalls: number
  compactions: number
  origin: SessionOrigin
  /** Agent working time: capped gaps between events, excluding the wait before each prompt */
  activeMs: number
}

export interface CodexDayStats {
  date: string
  sessions: number
  tokens: number
}

export interface CodexProjectStats {
  cwd: string
  projectName: string
  sessions: number
  totalTokens: number
  lastActive: number
  models: string[]
}

export interface CodexOverviewData {
  totalSessions: number
  totalTokens: number
  totalProjects: number
  avgTokensPerSession: number
  recentSessions: CodexSession[]
  topProjects: CodexProjectStats[]
  dailyStats: CodexDayStats[]
  modelBreakdown: Array<{ model: string; count: number }>
}

export interface CodexAnalyticsData {
  dailyStats: CodexDayStats[]
  modelBreakdown: Array<{ model: string; count: number }>
  topProjects: CodexProjectStats[]
  hourlyActivity: Array<{ hour: number; count: number }>
  toolStats: Array<{ name: string; totalCalls: number; sessionCount: number; isMcp: boolean }>
}

export interface CodexToolStat {
  name: string
  totalCalls: number
  sessionCount: number
  isMcp: boolean
}

export interface CodexToolsData {
  tools: CodexToolStat[]
  totalCalls: number
  totalNativeCalls: number
  totalMcpCalls: number
  totalTools: number
  topTool: string
}

export interface ShellCommandPattern {
  baseCmd: string
  subCmd: string | null
  category: string
  toolName: string   // e.g. 'Bash' | 'exec_command' | 'shell' | 'shell_command'
  count: number
  sessionCount: number
  exampleArgs: string
}

export interface ShellCommandCategory {
  name: string
  count: number
  commands: number
}

export interface ShellCommandsData {
  totalCommands: number
  uniqueBaseCommands: number
  categories: ShellCommandCategory[]
  patterns: ShellCommandPattern[]
  toolBreakdown: Array<{ tool: string; count: number }>
}

// Legacy aliases kept for backward compat
export type CodexCommandPattern = ShellCommandPattern
export type CodexCommandCategory = ShellCommandCategory
export type CodexCommandsData = ShellCommandsData

export type CodexEntryType = 'user' | 'assistant' | 'tool_call' | 'tool_result'

export interface CodexConversationEntry {
  type: CodexEntryType
  timestamp?: string
  text?: string
  toolName?: string
  toolArgs?: Record<string, unknown>
  toolOutput?: string
  callId?: string
  inputTokens?: number
  outputTokens?: number
}

export interface CodexSessionDetail {
  meta: {
    id: string
    title: string
    cwd: string
    projectName: string
    model: string
    reasoningEffort: string | null
    tokensUsed: number
    createdAt: number
    updatedAt: number
    durationMs: number
    activeMs: number
    source: string
    origin: SessionOrigin
    approvalMode: string
    cliVersion: string
    gitBranch: string | null
    gitOriginUrl: string | null
  }
  toolCallCounts: Record<string, number>
  messageCount: number
  userMessages: number
  userTurns: number
  compactions: number
  totalToolCalls: number
  entries: CodexConversationEntry[]
}
