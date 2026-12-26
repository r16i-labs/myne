# Myne

Your AI coding agent, reflected back at you.

Myne shows how you use Claude Code, Cowork and Codex CLI. Explore sessions, token usage, tools, shell commands and activity by project.

## Getting started

Use Node.js 20.9 or newer, any modern browser and local sessions from Claude Code or Codex CLI.

```bash
npx @r16i-labs/myne
```

Myne finds the folders below, starts a read-only server on 127.0.0.1 and opens [the dashboard](http://localhost:6963). Choose an agent. Refresh to see new sessions, or reload the page to discover new folders. Press Ctrl+C in the terminal to stop Myne.

- `--no-open` skips launching the browser.
- `--port 6964` changes the port. The flag takes precedence over `PORT`. The default is 6963 so your browser can reuse its IndexedDB cache between runs.

## Privacy and analytics

Myne reads files locally and parses them in your browser. It never writes to your session folders. Only your computer can reach the server. Other local processes can access the read-only endpoint.

Builds with a PostHog key send usage analytics by default. Page-view URLs can include session IDs and encoded project paths. Agent load events include counts of sessions, projects and tokens, tool usage totals and the top model. To disable telemetry, run

```bash
MYNE_TELEMETRY=0 npx @r16i-labs/myne
```

You can also set `MYNE_TELEMETRY` to `off` or `false`, or set `DO_NOT_TRACK=1`.

## Data sources

| Agent | Allowed paths | What Myne reads |
|---|---|---|
| Claude Code | `~/.claude/projects/**` | Transcripts, subagents and metadata |
| Claude Code | `~/.claude/sessions/*.json` | Running sessions |
| Codex CLI | `~/.codex/state_5.sqlite` | Thread and tool metadata |
| Codex CLI | `~/.codex/sessions/**`, `~/.codex/archived_sessions/**` | Rollout logs |
| Cowork (macOS) | `~/Library/Application Support/Claude*/local-agent-mode-sessions/**` | Audit logs and sidecars in the first matching folder |

The same Claude Code paths apply to `~/.claude-*` and `~/.claude_*` profiles. Use the Claude source filter to switch between profiles. All sources includes Cowork when available.

## Development

```bash
git clone git@github.com:r16i-labs/myne.git
cd myne
npm install          # prepare copies sql-wasm.wasm into public/
npm run dev          # Local server with Next dev at http://localhost:6963
npm test             # File access and HTTP checks
npm run build        # Production build
npm start            # Local server with the production build
```

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router) |
| Data access | Read-only localhost server + fetch |
| SQLite (Codex) | [sql.js](https://github.com/sql-js/sql.js) — SQLite compiled to WASM |
| Transcript summary cache | IndexedDB |
| Charts | Recharts |
| Styling | Tailwind CSS |
| Language | TypeScript |

---

## Project structure

```
bin/myne.js                       # CLI and local server
src/
├── app/
│   ├── page.tsx                  # Hosted instructions or local agent selector
│   ├── claude/
│   │   ├── layout.tsx            # Checks mode and folder availability
│   │   ├── page.tsx              # Dashboard (Recent / Active session toggle)
│   │   ├── sessions/             # Session list + detail
│   │   ├── projects/             # Project list + drill-down
│   │   ├── tools/                # Tool & MCP usage
│   │   ├── commands/             # Bash command patterns
│   │   └── analytics/            # Charts & trends
│   └── codex/                    # Same structure as claude/
├── components/
│   ├── Sidebar.tsx               # Navigation + refresh button + last-updated timestamp
│   ├── NoData.tsx                # Hosted, missing folder and error states
│   ├── ConversationView.tsx      # Claude session detail renderer
│   ├── CodexConversationView.tsx # Codex session detail renderer
│   ├── SessionsTable.tsx         # Reusable sessions list
│   ├── StatCard.tsx              # Metric card
│   └── charts/                   # Recharts wrappers (all 'use client')
├── contexts/
│   └── DataContext.tsx           # All parsed data + discovery/refresh/load actions
└── lib/
    ├── browser/
    │   ├── parse-claude.ts       # Parses ~/.claude via local fetches
    │   ├── parse-codex.ts        # Parses ~/.codex via sql.js and local fetches
    │   ├── parse-cowork.ts       # Reads Cowork sessions in place
    │   ├── fs-access.ts          # Fetch helpers and transcript summary cache
    │   └── cmd-patterns.ts       # Shared shell command normalization
    ├── types.ts                  # All shared TypeScript interfaces
    └── utils.ts                  # formatNumber, formatDate, formatDuration, shortModelName
```

---

## Key architectural decisions

**Local and hosted modes**

`bin/myne.js` handles `/__myne/*` and passes page requests to Next. The client checks `/__myne/roots` on load. Running Next alone serves the landing page and run-locally notices without file access. No API routes live in `src/app`.

**sql.js (WASM SQLite) for Codex**
Codex stores its thread metadata in `~/.codex/state_5.sqlite`. Since `node:sqlite` is server-only, the browser loads the database file as an `ArrayBuffer` and opens it with sql.js. The database is queried and then closed (`db.close()`) immediately — it does not stay in WASM memory.

**DataContext as the single data store**
All parsed data lives in `src/contexts/DataContext.tsx` as React state. Pages read from it via `useData()`. Heavy operations are lazy: commands data is loaded on first visit to the Commands page; session detail entries are loaded on demand.

**Everything is `'use client'`**
All pages under `/claude` and `/codex` are client components. Layouts check the mode and available folders before showing dashboards.

**Shell command normalization**
Both Claude's `Bash` tool and Codex's `exec_command`/`shell` tools run shell commands with different argument schemas. `src/lib/browser/cmd-patterns.ts` provides shared `normalizeCommand()` and `classifyCommand()` logic for both parsers. Handles: `/bin/zsh -lc "..."` wrappers, `cd /path && cmd` compounds, `VAR=value` env prefixes, multiline script representative-line extraction.

---

## Adding a new agent

1. Define the root and allowed paths in `bin/myne.js`. Create `src/lib/browser/parse-<agent>.ts` — read its data files via local fetches, export typed functions
2. Add types to `src/lib/types.ts`
3. Add a state slice and actions to `src/contexts/DataContext.tsx`
4. Create `src/app/<agent>/layout.tsx` checking mode and folder availability
5. Create `src/app/<agent>/` pages mirroring the `claude/` or `codex/` structure (all `'use client'`)
6. Add nav items to `src/components/Sidebar.tsx`
7. Add an entry card to `src/app/page.tsx`
