# Myne — Codebase Guide for AI Agents

Local-first browser dashboard for Claude Code and Codex CLI session analytics. Next.js 15 app — all data parsing runs in the browser via the File System Access API. No backend, no API routes, no Node.js runtime involved in data access.

---

## Design system

The UI follows the "instrument ledger" design system documented in **DESIGN.md**
(read it before touching any UI). All colors/fonts/radii are tokens:

- Color tokens: `:root` block in `src/app/globals.css` (RGB channel triplets)
- Tailwind semantic names (`bg-canvas`, `text-ink-dim`, `border-line`, accents
  `claude`/`codex`/`cowork`/`ok`/`warn`/`danger`/`info`): `tailwind.config.ts`
- Fonts (IBM Plex Sans/Mono, Instrument Serif): `src/app/layout.tsx` via next/font
- Recharts palette: `src/lib/theme.ts`

Never use raw palette classes (`slate-*`, `blue-*`, …) or hex literals in
components. To restyle the app, edit the token files only.

---

## Commands

```bash
npm install      # Also runs postinstall: copies sql-wasm.wasm → public/
npm run dev      # Start dev server at http://localhost:3000
npm run build    # Production build
npm run start    # Serve production build
```

No Node version constraint for data access — sql.js replaced `node:sqlite`. Node 18+ is sufficient to run Next.js.

---

## Architecture

### Data layer (browser-only)

All data access runs client-side. There are no API routes.

| File | Purpose |
|---|---|
| `src/lib/browser/parse-claude.ts` | Parses `~/.claude` via File System Access API. All session JSONL parsing lives here. |
| `src/lib/browser/parse-codex.ts` | Parses `~/.codex` via sql.js (WASM SQLite) + File System Access API. |
| `src/lib/browser/fs-access.ts` | File System Access API helpers (`readTextFile`, `readBinaryFile`, `listFiles`, `listDirs`, `getSubDir`) and IndexedDB handle persistence (`saveHandle`, `loadHandle`, `removeHandle`). |
| `src/lib/browser/cmd-patterns.ts` | Shared shell command normalization and classification. Used by both parsers. |
| `src/lib/types.ts` | All shared TypeScript interfaces. |
| `src/lib/utils.ts` | Pure formatting helpers: `formatNumber`, `formatRelativeTime`, `formatDuration`, `shortModelName`, `projectDisplayName`. |

### State management

`src/contexts/DataContext.tsx` is the single source of truth. It holds two slices:

```typescript
interface ClaudeState {
  handle: FileSystemDirectoryHandle | null  // null = not connected
  data: ClaudeData | null                   // null = not yet parsed
  loading: boolean
  error: string | null
  lastUpdated: Date | null
}

interface CodexState extends ClaudeState {
  _loaded: CodexLoadedData | null  // raw thread rows needed for detail + commands lazy loading
}
```

Pages consume state via `useData()`. Actions:
- `connectClaude()` / `connectCodex()` — opens folder picker, saves handle, triggers parse
- `refreshClaude()` / `refreshCodex()` — re-parses from the stored handle
- `loadClaudeCommands()` / `loadCodexCommands()` — lazy loads command data (expensive re-scan)
- `loadClaudeSessionDetail(id)` / `loadCodexSessionDetail(id)` — lazy loads one session's entries

Handles are persisted to IndexedDB (`myne-fs-v1` database, `handles` store) and restored on mount. On restore, `verifyPermission()` is called — if the browser requires re-grant, the user sees `FolderPicker` again.

### Pages

All pages are `'use client'`. Layouts gate on folder connection.

```
/                             Landing — agent selector (src/app/page.tsx)
/claude                       Claude dashboard — Recent/Active session toggle
/claude/sessions              Session list with search
/claude/sessions/[id]         Session detail (conversation view)
/claude/projects              Project list
/claude/projects/[slug]       Project drill-down (slug = encodeURIComponent(cwd))
/claude/tools                 Tool & MCP usage
/claude/commands              Bash command patterns (lazy loaded)
/claude/analytics             Charts & trends

/codex/*                      Mirror structure of /claude/*
```

### Components

```
src/components/
├── Sidebar.tsx                Nav + refresh button + last-updated timestamp.
│                              Calls refreshClaude/refreshCodex from DataContext.
├── FolderPicker.tsx           Shown by layout when handle is null or errored.
│                              Includes hidden-folder tips (macOS: ⌘⇧., Windows: %USERPROFILE%).
├── ConversationView.tsx       Renders Claude session entries ('use client')
├── CodexConversationView.tsx  Renders Codex session entries ('use client')
├── SessionsTable.tsx          Reusable sessions list table
├── StatCard.tsx               Metric card
└── charts/                    All Recharts components — all require 'use client'
    ├── HourlyActivityChart.tsx  Shared 6am→6am histogram. Props: data, accentColor
    ├── ActivityChart.tsx
    ├── TokensChart.tsx
    ├── ModelChart.tsx
    ├── ToolsChart.tsx
    └── CodexActivityChart.tsx
```

---

## Critical patterns

### All pages are 'use client'

There are no server components under `/claude` or `/codex`. Every page reads from `useData()`. Layouts (`src/app/claude/layout.tsx`, `src/app/codex/layout.tsx`) handle the connect gate:

```tsx
'use client'
export default function ClaudeLayout({ children }) {
  const { claude, connectClaude, fsSupported } = useData()
  if (!claude.handle || claude.error)
    return <FolderPicker agent="claude" onConnect={connectClaude} ... />
  return <><Sidebar .../><main>{claude.loading ? <Spinner/> : children}</main></>
}
```

### Params in dynamic routes

Next.js 15 makes `params` a Promise. Use `React.use()` to unwrap:

```tsx
'use client'
import { use } from 'react'
export default function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  ...
}
```

Never call `await params` — that causes a server/client mismatch error.

### Lazy loading pattern

Commands and session details are not loaded upfront. The pattern:

```tsx
// Commands page — load once on mount
useEffect(() => { loadClaudeCommands() }, [loadClaudeCommands])
const commands = claude.data?.commands  // null until loaded

// Session detail page
const [detail, setDetail] = useState<SessionDetail | null>(null)
useEffect(() => {
  loadClaudeSessionDetail(id).then(setDetail)
}, [id])
```

### Tailwind dynamic classes — do not interpolate

Tailwind's JIT scanner does static analysis. Dynamic class names are purged:

```tsx
// WRONG — 'bg-blue-600' will be purged
const color = 'blue'
<div className={`bg-${color}-600`} />

// RIGHT — full class name as a string literal
const cls = isClaude ? 'bg-blue-600' : 'bg-green-600'
<div className={cls} />
```

This applies everywhere, including conditional accent colors per agent.

### Claude JSONL format

Each line in `~/.claude/projects/<slug>/<session-id>.jsonl` is a `SessionEntry`:
- `type: 'user'` — user message, may contain `tool_result` blocks
- `type: 'assistant'` — has `message.content` array of `ContentBlock`
- `type: 'system'` — session metadata (cwd, gitBranch, entrypoint, version)
- Tool calls live in assistant `content` blocks: `{ type: 'tool_use', name: 'Bash', input: { command, description } }`

Active sessions come from `~/.claude/sessions/*.json` files — one JSON file per running claude process, containing `{ pid, sessionId, cwd, startedAt, entrypoint }`. These are process-level files written by Claude Code and deleted when the process exits.

### Codex JSONL format

Each line in `~/.codex/sessions/**/*.jsonl` is a rollout event:
- `type: 'response_item'` — the important one. `payload.role` = `'user'|'assistant'`, or `payload.type` = `'function_call'|'function_call_output'`
- `function_call`: `payload.name` (tool name), `payload.arguments` (JSON string), `payload.call_id`
- `function_call_output`: `payload.call_id` (matches a prior `function_call`), `payload.output`
- `custom_tool_call` / `custom_tool_call_output`: newer Codex logs most tools (`exec`, `apply_patch`) this way — `payload.input` is a raw string, output is an array of `input_text` blocks
- User prompts are `payload.role === 'user'` messages, but Codex injects context the same way (AGENTS.md, `<environment_context>`, `<skill>`, …). `isUserPrompt()` in `parse-codex.ts` filters those out. There is no reliable `event_msg/user_message` event.
- Codex timestamps are **Unix epoch seconds** (not ISO strings) — use `new Date(ts * 1000)`

Codex has no process-tracking equivalent to Claude's active sessions. "Active" on the Codex dashboard is a recency heuristic: sessions with `updatedAt` within the last 30 minutes.

### Shell command extraction per tool

| Tool | Agent | Arg schema |
|---|---|---|
| `Bash` | Claude | `input.command` — string, may be multiline |
| `exec_command` | Codex | `args.cmd` — string |
| `shell` | Codex | `args.command` — array `["bash", "-lc", "<cmd>"]`, real command is last element |
| `shell_command` | Codex | Same as `shell`, string fallback |

`extractRepresentativeLine()` in `cmd-patterns.ts` handles multiline Claude Bash inputs by finding the first non-comment, non-assignment line.

### MCP tool detection (Claude)

Tool names starting with `mcp__` are MCP tools. Format: `mcp__<server>__<tool>`. Parsed in `buildToolsData()` in `parse-claude.ts`.

### MCP tool detection (Codex)

Query `thread_dynamic_tools` table for distinct tool names. Any name present there is an MCP tool; everything else is native.

### Project slugs (Claude)

`~/.claude/projects/` uses directory names that encode the project path with `-` replacing `/`. Decode with `slugToDisplayPath()` in `parse-claude.ts`. For project detail page URLs: `slug = encodeURIComponent(cwd)` (the actual cwd path, not the directory-name slug).

---

## Type reference

### Key Claude types

```typescript
SessionMeta        // Parsed summary of one session file — held in memory for all sessions
SessionEntry       // One JSONL line from a session file — only loaded for detail view
ContentBlock       // A block within a message (text, tool_use, tool_result, thinking)
ActiveSessionInfo  // One running claude process: { pid, sessionId, cwd, startedAt, entrypoint }
ToolStats          // Per-tool call counts with MCP metadata
AnalyticsData      // Aggregated charts data
```

### Key Codex types

```typescript
CodexSession            // One thread from the SQLite DB — held in memory for all sessions
CodexSessionDetail      // Full detail with parsed JSONL entries — loaded on demand
CodexConversationEntry  // One parsed event (user/assistant/tool_call/tool_result)
CodexToolsData          // Tool stats with isMcp classification
CodexAnalyticsData      // Aggregated Codex charts data
CodexLoadedData         // Internal: includes _threads for lazy detail/commands loading
```

### Shared shell command types

```typescript
ShellCommandPattern   // baseCmd, subCmd, category, toolName, count, sessionCount, exampleArgs
ShellCommandCategory  // name, count, commands (distinct base cmd count)
ShellCommandsData     // totalCommands, uniqueBaseCommands, categories[], patterns[], toolBreakdown[]
```

---

## Browser storage & memory footprint

| Storage | What | Size |
|---|---|---|
| IndexedDB | Folder handles, plus one cached summary per Claude transcript | ~1 KB × transcript count (under 1 MB for ~700) |
| localStorage / sessionStorage | Nothing | 0 |
| Cache API / Service Worker | Nothing | 0 |
| JS heap — Claude sessions | `SessionMeta[]` (always loaded) | ~600 bytes × session count |
| JS heap — Codex sessions | `CodexSession[]` + `_threads` | ~800 bytes × session count |
| JS heap — overview/analytics/tools | Aggregated stats | ~200–500 KB |
| JS heap — commands (lazy) | `ShellCommandsData` | ~100 KB–1 MB |
| WASM — sql.js module | sql.js binary (permanent for tab) | ~1.3 MB |
| WASM — SQLite DB | Loaded during parse, freed by `db.close()` | Transient |

Typical total for a moderate user: 3–6 MB. Session detail entries are transient — loaded per navigation, not cached.

---

## Common gotchas

- **Browser requirement** — File System Access API is Chrome/Edge 86+ only. Firefox and Safari will show the "Browser not supported" screen.
- **Hidden folders** — macOS users must press `⌘ ⇧ .` in the folder picker to reveal `.claude` and `.codex`. Windows users type the full path in the address bar (`%USERPROFILE%\.claude`). `FolderPicker.tsx` shows these hints.
- **Tailwind JIT purging** — never interpolate class names from variables. See the pattern section above.
- **`use(params)` for dynamic routes** — Next.js 15 requires `React.use()` to unwrap async params in client components. Do not `await params`.
- **Codex `rollout_path`** — stored as an absolute path in SQLite, written by Codex. `absToRelSegments()` in `fs-access.ts` converts it to segments relative to the root handle. Will not resolve if the handle root name doesn't match the path.
- **HourlyActivityChart order** — hours run 6am→5am (not 0→23). `HOUR_ORDER = Array.from({length:24}, (_,i) => (i+6)%24)`
- **sql.js WASM path** — `sql-wasm.wasm` must be in `public/`. The `postinstall` script in `package.json` copies it from `node_modules/sql.js/dist/`. If it's missing after a fresh install, run `npm install` again.
- **Active session elapsed time** — use `SessionMeta.startTime` (JSONL-derived ISO string) as the source of truth, not `ActiveSessionInfo.startedAt` (process launch time). They differ when claude-desktop restarts.

---

## What deliberately does not exist

- No API routes — `src/app/api/` does not exist
- No server-side data access — no `fs`, `path`, `os`, or `node:sqlite` imports in any page or component
- No backend of any kind
- No authentication
- No network requests from the app (beyond loading the Next.js app itself)
- No write operations to `~/.claude` or `~/.codex`
- No `better-sqlite3` — sql.js is used instead (WASM, no native addon)
- No `serverExternalPackages` in `next.config.ts`
- No Service Worker or Cache API usage
