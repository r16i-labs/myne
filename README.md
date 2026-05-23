# Myne

Your AI coding agent, reflected back at you.

Myne is a local-first browser dashboard that reads your Claude Code and OpenAI Codex CLI session data and surfaces patterns about how you actually use AI coding agents — token spend, tool usage, shell command habits, session history, and more. Nothing leaves your machine.

---

## Requirements

- **Chrome 86+ or Edge 86+** — requires the [File System Access API](https://developer.mozilla.org/en-US/docs/Web/API/File_System_Access_API)
- **Claude Code** installed and used at least once (data lives in `~/.claude/`)
- **OpenAI Codex CLI** installed and used at least once (data lives in `~/.codex/`) — optional

> Firefox and Safari are not supported — they do not implement the File System Access API.

---

## Getting started

```bash
git clone git@github.com:r16i-labs/myne.git
cd myne
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in Chrome or Edge.

On first load, click an agent card and grant read access to your `~/.claude` or `~/.codex` folder when the browser's folder picker appears. Your permission is remembered across page reloads via IndexedDB. All parsing happens in-browser — no data is sent anywhere.

**Tip — hidden folders on macOS:** In the folder picker, press `⌘ ⇧ .` to reveal hidden folders like `.claude` and `.codex`.

---

## Data sources

| Agent | Location | What's read |
|---|---|---|
| Claude Code | `~/.claude/projects/**/*.jsonl` | Session JSONL files (messages, tool calls, tokens) |
| Claude Code | `~/.claude/sessions/*.json` | Active session process files (live session detection) |
| Codex CLI | `~/.codex/state_5.sqlite` | SQLite DB (threads, tools, metadata) |
| Codex CLI | `~/.codex/sessions/**/*.jsonl` | Rollout JSONL files (messages, function calls) |

All reads are **read-only**. Myne never writes to these directories.

---

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 15 (App Router) |
| Data access | File System Access API (browser native) |
| SQLite (Codex) | [sql.js](https://github.com/sql-js/sql.js) — SQLite compiled to WASM |
| Handle persistence | IndexedDB — stores `FileSystemDirectoryHandle` across reloads |
| Charts | Recharts |
| Styling | Tailwind CSS |
| Language | TypeScript |

---

## Project structure

```
src/
├── app/
│   ├── page.tsx                  # Landing page (agent selector)
│   ├── claude/
│   │   ├── layout.tsx            # Gates on folder access; shows FolderPicker if not connected
│   │   ├── page.tsx              # Dashboard (Recent / Active session toggle)
│   │   ├── sessions/             # Session list + detail
│   │   ├── projects/             # Project list + drill-down
│   │   ├── tools/                # Tool & MCP usage
│   │   ├── commands/             # Bash command patterns
│   │   └── analytics/            # Charts & trends
│   └── codex/                    # Same structure as claude/
├── components/
│   ├── Sidebar.tsx               # Navigation + refresh button + last-updated timestamp
│   ├── FolderPicker.tsx          # Folder access grant UI (shown before data is connected)
│   ├── ConversationView.tsx      # Claude session detail renderer
│   ├── CodexConversationView.tsx # Codex session detail renderer
│   ├── SessionsTable.tsx         # Reusable sessions list
│   ├── StatCard.tsx              # Metric card
│   └── charts/                   # Recharts wrappers (all 'use client')
├── contexts/
│   └── DataContext.tsx           # All parsed data + connect/refresh/load actions
└── lib/
    ├── browser/
    │   ├── parse-claude.ts       # Parses ~/.claude via File System Access API
    │   ├── parse-codex.ts        # Parses ~/.codex via sql.js + File System Access API
    │   ├── fs-access.ts          # File System Access API helpers + IndexedDB persistence
    │   └── cmd-patterns.ts       # Shared shell command normalization
    ├── types.ts                  # All shared TypeScript interfaces
    └── utils.ts                  # formatNumber, formatDate, formatDuration, shortModelName
```

---

## Key architectural decisions

**Browser-only, no backend**
There are no API routes, no server-side code, and no Node.js runtime involvement beyond serving the Next.js app. All data parsing runs in the browser using the File System Access API. The app works entirely offline once loaded.

**File System Access API for data reads**
The user grants read access to `~/.claude` and/or `~/.codex` via the browser's native folder picker (`showDirectoryPicker`). The resulting `FileSystemDirectoryHandle` is persisted to IndexedDB so permission survives page reloads without re-prompting (subject to browser permission policy). All file reads go through `src/lib/browser/fs-access.ts`.

**sql.js (WASM SQLite) for Codex**
Codex stores its thread metadata in `~/.codex/state_5.sqlite`. Since `node:sqlite` is server-only, the browser loads the database file as an `ArrayBuffer` and opens it with sql.js. The database is queried and then closed (`db.close()`) immediately — it does not stay in WASM memory.

**DataContext as the single data store**
All parsed data lives in `src/contexts/DataContext.tsx` as React state. Pages read from it via `useData()` — no `fetch()` calls, no `useEffect` data loading. Heavy operations are lazy: commands data is loaded on first visit to the Commands page; session detail entries are loaded on demand.

**Everything is `'use client'`**
All pages under `/claude` and `/codex` are client components. The layouts gate on whether a folder handle is connected and render `FolderPicker` if not.

**Shell command normalization**
Both Claude's `Bash` tool and Codex's `exec_command`/`shell` tools run shell commands with different argument schemas. `src/lib/browser/cmd-patterns.ts` provides shared `normalizeCommand()` and `classifyCommand()` logic for both parsers. Handles: `/bin/zsh -lc "..."` wrappers, `cd /path && cmd` compounds, `VAR=value` env prefixes, multiline script representative-line extraction.

**Read-only, local-only**
No write operations to `~/.claude` or `~/.codex`. No network calls from the app. No telemetry (beyond optional PostHog if wired up). No authentication.

---

## Adding a new agent

1. Create `src/lib/browser/parse-<agent>.ts` — read its data files via File System Access API, export typed functions
2. Add types to `src/lib/types.ts`
3. Add a state slice and actions to `src/contexts/DataContext.tsx`
4. Create `src/app/<agent>/layout.tsx` gating on folder connection
5. Create `src/app/<agent>/` pages mirroring the `claude/` or `codex/` structure (all `'use client'`)
6. Add nav items to `src/components/Sidebar.tsx`
7. Add an entry card to `src/app/page.tsx`

---

## Scripts

```bash
npm install          # Also copies sql-wasm.wasm → public/ (postinstall hook)
npm run dev          # Development server (http://localhost:3000)
npm run build        # Production build
npm run start        # Serve production build
```
