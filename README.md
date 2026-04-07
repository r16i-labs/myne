# Myne

Your AI coding agent, reflected back at you.

Myne is a local-first desktop dashboard that reads your Claude Code and OpenAI Codex CLI session data and surfaces patterns about how you actually use AI coding agents — token spend, tool usage, shell command habits, session history, and more. Nothing leaves your machine.

---

## Requirements

- **Node.js 22.5+** — required for the built-in `node:sqlite` module (`DatabaseSync`)
- **Claude Code** installed and used (data lives in `~/.claude/`)
- **OpenAI Codex CLI** installed and used (data lives in `~/.codex/`) — optional, Claude-only works fine

---

## Getting started

```bash
git clone git@github.com:r16i-labs/myne.git
cd myne
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

The app auto-detects your local agent data on first load — no configuration needed.

---

## Data sources

| Agent | Location | What's read |
|---|---|---|
| Claude Code | `~/.claude/projects/**/*.jsonl` | Session JSONL files (messages, tool calls, tokens) |
| Codex CLI | `~/.codex/state_5.sqlite` | SQLite DB (threads, tools, metadata) |
| Codex CLI | `~/.codex/sessions/**/*.jsonl` | Rollout JSONL files (messages, function calls) |

All reads are **read-only**. Myne never writes to these directories.

---

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 15 (App Router) |
| Database | `node:sqlite` (`DatabaseSync`) — Node 22.5+ built-in, no native addons |
| Charts | Recharts |
| Styling | Tailwind CSS |
| Language | TypeScript |

---

## Project structure

```
src/
├── app/
│   ├── page.tsx                  # Landing page (agent selector)
│   ├── claude/                   # Claude Code section
│   │   ├── page.tsx              # Dashboard
│   │   ├── sessions/             # Session list + detail
│   │   ├── projects/             # Project list + drill-down
│   │   ├── tools/                # Tool & MCP usage
│   │   ├── commands/             # Bash command patterns
│   │   └── analytics/            # Charts & trends
│   ├── codex/                    # Codex CLI section (same structure)
│   └── api/
│       ├── claude/               # REST endpoints for Claude data
│       └── codex/                # REST endpoints for Codex data
├── components/
│   ├── Sidebar.tsx               # Navigation
│   ├── ConversationView.tsx      # Claude session detail renderer
│   ├── CodexConversationView.tsx # Codex session detail renderer
│   └── charts/                   # Recharts wrappers (all 'use client')
└── lib/
    ├── parse-claude.ts           # All Claude data access functions
    ├── parse-codex.ts            # All Codex data access functions
    ├── cmd-patterns.ts           # Shared shell command normalization
    ├── types.ts                  # Shared TypeScript types
    └── utils.ts                  # formatNumber, formatDate, etc.
```

---

## Key architectural decisions

**`node:sqlite` instead of `better-sqlite3`**
Avoids native addon compilation and architecture mismatch errors (arm64/x86_64). Requires Node 22.5+. All query results are cast with `as unknown as T[]` since the built-in module returns `Record<string, SQLOutputValue>`.

**Server components for data, client components for charts**
Pages that only display data are Next.js server components (no `'use client'`). Recharts and interactive pages use `'use client'`. API routes (`/api/claude/*`, `/api/codex/*`) are used by client pages that need interactivity.

**Read-only, local-only**
There is no backend, no database of our own, no auth, no network calls. The app is a thin rendering layer over the agent data files already on your machine.

**Shell command normalization (`src/lib/cmd-patterns.ts`)**
Both Claude's `Bash` tool and Codex's `exec_command`/`shell` tools run shell commands, but with different argument schemas. `cmd-patterns.ts` provides shared `normalizeCommand()` and `classifyCommand()` logic used by both parsers. Normalizations include: stripping `/bin/zsh -lc "..."` wrappers, unwrapping `cd /path && cmd` compounds, stripping `VAR=value` env prefixes, and extracting the representative line from multiline scripts.

---

## Adding a new agent

1. Create `src/lib/parse-<agent>.ts` — read its local data files, export typed query functions
2. Add types to `src/lib/types.ts`
3. Create `src/app/<agent>/` pages mirroring the `claude/` or `codex/` structure
4. Create `src/app/api/<agent>/` routes
5. Add nav items to `src/components/Sidebar.tsx`
6. Add an entry card to `src/app/page.tsx`

---

## Scripts

```bash
npm run dev      # Development server with hot reload (http://localhost:3000)
npm run build    # Production build
npm run start    # Serve production build
```

---

## Node version

If you see errors about `node:sqlite` or `DatabaseSync`:

```bash
node --version   # must be >= 22.5.0
```

Use [nvm](https://github.com/nvm-sh/nvm) to switch: `nvm install 22 && nvm use 22`.
