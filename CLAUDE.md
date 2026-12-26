# Myne — Codebase Guide for AI Agents

Local dashboard for Claude Code, Cowork and Codex CLI session analytics. `npx @r16i-labs/myne` runs Next.js 16 and a read-only file endpoint on 127.0.0.1. The browser parses the data. The hosted site serves the landing page without the local server.

---

## Design system

The UI follows the "instrument ledger" design system documented in **DESIGN.md**
(read it before touching any UI). All colors/fonts/radii are tokens:

- Color tokens: `:root` block in `src/app/globals.css` (RGB channel triplets)
- Tailwind semantic names (`bg-canvas`, `text-ink-dim`, `border-line`, accents
  `claude`/`codex`/`cowork`/`ok`/`warn`/`danger`/`info`): `tailwind.config.mjs`
- Fonts (IBM Plex Sans/Mono, Instrument Serif): `src/app/layout.tsx` via next/font
- Recharts palette: `src/lib/theme.ts`

Never use raw palette classes (`slate-*`, `blue-*`, …) or hex literals in
components. To restyle the app, edit the token files only.

---

## Commands

```bash
npm install      # prepare copies sql-wasm.wasm into public/
npm run dev      # node bin/myne.js --dev at http://localhost:6963
npm run build    # Production Next.js build
npm start        # node bin/myne.js
npm test         # node --test bin/
```

Use Node 20.9+ and a modern browser. Pass `--no-open` to skip launching the browser or `--port <n>` to override PORT and the default 6963. With a PostHog key in the build, page views and agent totals are enabled by default. Set `MYNE_TELEMETRY=0` (also `off` or `false`) or `DO_NOT_TRACK=1` at launch to opt out.

---

## Architecture

### Data layer

| File | Purpose |
|---|---|
| `bin/myne.js` | Serves Next and handles /__myne/{roots,list,file,config} locally. Checks Host on all requests and Origin and fetch site on the endpoint. |
| `src/lib/browser/parse-claude.ts` | Parses Claude Code JSONL. Checks size and mtime from listings before fetching transcripts. |
| `src/lib/browser/parse-cowork.ts` | Parses Cowork audit logs and sidecars in place on macOS. |
| `src/lib/browser/parse-codex.ts` | Parses Codex logs and the thread index via sql.js (WASM SQLite). |
| `src/lib/browser/fs-access.ts` | Fetch-backed file and listing helpers. A Dir holds a root ID, relative segments and basename. IndexedDB stores transcript summaries for all three agents. |
| `src/lib/browser/cmd-patterns.ts` | Shared shell command normalization and classification. Used by both parsers. |
| `src/lib/types.ts` | All shared TypeScript interfaces. |
| `src/lib/utils.ts` | Pure formatting helpers: `formatNumber`, `formatRelativeTime`, `formatDuration`, `shortModelName`, `projectDisplayName`. |

### State management

`src/contexts/DataContext.tsx` is the single source of truth. On mount it asks `/__myne/roots` for folders. Mode starts as `checking`, then becomes `local` on success or `hosted` on failure. Each local slice has a `Dir` in its handle field, parsed data, loading/error state and a timestamp. Codex keeps thread rows for lazy loading.

The primary Claude folder is `~/.claude` or the first matching profile. Its summary cache key is `default`. Extra profiles use their root IDs. The all-sources view also merges Cowork. No directory handles are persisted.

Pages consume state via `useData()`. Refresh parses known folders again, including Cowork on Claude refresh. Reload to discover new folders. Commands and session details load on demand via the agent's context callbacks.

### Pages

All pages are `'use client'`. Layouts gate on mode and folder availability.

```
/                             Hosted command or local agent selector (src/app/page.tsx)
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
├── NoData.tsx                 Checking, hosted, missing folder or parse error.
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

There are no server components under `/claude` or `/codex`. Every page reads from `useData()`. Layouts (`src/app/claude/layout.tsx`, `src/app/codex/layout.tsx`) show `NoData` while checking, on the hosted site, when the agent folder is missing or when parsing fails. During parsing the main content shows a spinner.

### Params in dynamic routes

Next.js 15 and later make `params` a Promise. Use `React.use()` to unwrap:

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
| IndexedDB | One cached summary per transcript | ~1 KB × transcript count (under 1 MB for ~700) |
| localStorage | PostHog state when enabled | Varies |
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

- **Origin** — IndexedDB is per origin. Keep localhost and port 6963 stable to reuse cached summaries.
- **Packaging** — ship the normal Next build and `next.config.mjs`. A TypeScript config would require a dev dependency at startup.
- **File access** — allow only Claude `projects/**` and `sessions/*.json`, Codex `state_5.sqlite`, `sessions/**` and `archived_sessions/**`, and the first macOS `~/Library/Application Support/Claude*/local-agent-mode-sessions` tree. Validate both requested and resolved paths. Skip symlinks in listings.
- **Tailwind JIT purging** — never interpolate class names from variables. See the pattern section above.
- **`use(params)` for dynamic routes** — Next.js 15 and later require `React.use()` to unwrap async params in client components. Do not `await params`.
- **Codex `rollout_path`** — stored as an absolute path in SQLite, written by Codex. `absToRelSegments()` in `fs-access.ts` converts it to segments relative to the root. Will not resolve if the root name doesn't match the path.
- **HourlyActivityChart order** — hours run 6am→5am (not 0→23). `HOUR_ORDER = Array.from({length:24}, (_,i) => (i+6)%24)`
- **sql.js WASM path** — `sql-wasm.wasm` must be in `public/`. The `prepare` script in `package.json` copies it from `node_modules/sql.js/dist/`. If it's missing after a fresh install, run `npm install` again.
- **Active session elapsed time** — use `SessionMeta.startTime` (JSONL-derived ISO string) as the source of truth, not `ActiveSessionInfo.startedAt` (process launch time). They differ when claude-desktop restarts.

---

## What deliberately does not exist

- No API routes under `src/app` and no local file server in the hosted deployment
- No filesystem access in pages or components. Only `bin/myne.js` serves local files, on 127.0.0.1 only
- No authentication or writes to any data root
- No `better-sqlite3` — sql.js is used instead (WASM, no native addon)
- No `serverExternalPackages` in `next.config.mjs`
- No Service Worker or Cache API usage
