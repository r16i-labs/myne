'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useData } from '@/contexts/DataContext'

// ─── Home-folder tree ─────────────────────────────────────────────────────────
// What Myne opens inside ~. Rows marked `read` are the only things it touches.

type Row = {
  prefix: string
  name: string
  note?: string
  kind: 'folder' | 'read' | 'skip' | 'path'
  accent?: 'claude' | 'codex' | 'cowork'
  sample?: boolean
}

const TREE: Row[] = [
  { prefix: '├── ', name: '.claude/', note: 'Claude Code', kind: 'folder', accent: 'claude' },
  { prefix: '│   ├── ', name: 'projects/', note: 'session transcripts', kind: 'read', accent: 'claude' },
  { prefix: '│   ├── ', name: 'sessions/*.json', note: 'running sessions', kind: 'read', accent: 'claude' },
  { prefix: '│   └── ', name: 'settings, credentials, history', kind: 'skip' },
  { prefix: '├── ', name: '.claude-work/', note: 'same files in each', kind: 'read', accent: 'claude', sample: true },
  { prefix: '├── ', name: '.codex/', note: 'Codex', kind: 'folder', accent: 'codex' },
  { prefix: '│   ├── ', name: 'state_5.sqlite', note: 'thread index', kind: 'read', accent: 'codex' },
  { prefix: '│   ├── ', name: 'sessions/', note: 'session logs', kind: 'read', accent: 'codex' },
  { prefix: '│   ├── ', name: 'archived_sessions/', note: 'archived logs', kind: 'read', accent: 'codex' },
  { prefix: '│   └── ', name: 'settings, credentials, history', kind: 'skip' },
  { prefix: '├── ', name: 'Library/', kind: 'path' },
  { prefix: '│   └── ', name: 'Application Support/Claude*/', note: 'Cowork, if present', kind: 'folder', accent: 'cowork' },
  { prefix: '│       └── ', name: 'local-agent-mode-sessions/', note: 'Cowork sessions', kind: 'read', accent: 'cowork' },
  { prefix: '└── ', name: 'everything else', kind: 'skip' },
]

// Full literals — Tailwind JIT cannot see interpolated class names.
const ACCENT_TEXT = { claude: 'text-claude', codex: 'text-codex', cowork: 'text-cowork' }
const ACCENT_DOT = { claude: 'bg-claude', codex: 'bg-codex', cowork: 'bg-cowork' }

function TreeRow({ row }: { row: Row }) {
  const accent = row.accent ?? 'claude'
  const isFolder = row.kind === 'folder' || (row.kind === 'read' && row.name.startsWith('.'))
  const nameCls =
    isFolder ? `${ACCENT_TEXT[accent]} font-medium`
    : row.kind === 'read' ? 'text-ink'
    : row.kind === 'path' ? 'text-ink-dim'
    : 'text-ink-faint'

  return (
    <li className="contents">
      <span className="whitespace-pre">
        <span className="text-line-strong">{row.prefix}</span>
        <span className={nameCls}>{row.name}</span>
        {row.sample && <span className="microlabel text-ink-dim ml-3">Sample</span>}
        {isFolder && row.note && (
          <span className="block sm:hidden text-ink-dim pl-[4ch] whitespace-normal">{row.note}</span>
        )}
      </span>
      <span className="flex items-center gap-2 justify-end sm:justify-start">
        {row.kind === 'read' && <span className={`w-[9px] h-[9px] shrink-0 ${ACCENT_DOT[accent]}`} aria-hidden="true" />}
        {row.kind === 'skip' && (
          <span className="w-[9px] h-[9px] shrink-0 border border-ink-dim" aria-label="never opened" />
        )}
        {row.note && (
          <span className="hidden sm:inline whitespace-nowrap text-ink-dim">{row.note}</span>
        )}
      </span>
    </li>
  )
}

// ─── Command + entry points ───────────────────────────────────────────────────

function CommandBlock() {
  const [copied, setCopied] = useState(false)

  async function copy() {
    await navigator.clipboard.writeText('npx @r16i-labs/myne')
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-4 bg-raised border border-line-strong rounded-sm pl-5 pr-2 py-2">
        <code className="font-mono text-lg text-ink">
          <span className="text-ink-faint select-none">$ </span>npx <span className="whitespace-nowrap">@r16i-labs/myne</span>
        </code>
        <button
          type="button"
          onClick={copy}
          className={`font-mono text-xs px-3 py-1.5 rounded-sm border transition-colors duration-150 ${
            copied
              ? 'border-ok/40 bg-ok/10 text-ok'
              : 'border-claude/40 text-claude hover:border-claude/70 bg-overlay'
          }`}
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <p className="mt-3 text-sm text-ink-dim">
        Run it in any terminal. Needs Node 20.9 or newer.
      </p>
    </div>
  )
}

function EntryPoint({ href, name, accent }: {
  href: string
  name: string
  accent: 'claude' | 'codex'
}) {
  const text = accent === 'claude' ? 'text-claude' : 'text-codex'
  const bar = accent === 'claude' ? 'bg-claude' : 'bg-codex'
  const hoverBorder = accent === 'claude' ? 'hover:border-claude/40' : 'hover:border-codex/40'

  return (
    <Link
      href={href}
      className={`group relative flex items-center justify-between gap-4 card pl-6 pr-5 py-4 transition-colors duration-150 ${hoverBorder}`}
    >
      <span className={`absolute left-0 top-3 bottom-3 w-0.5 ${bar}`} />
      <span className="text-base font-medium text-ink">{name}</span>
      <span className={`inline-flex items-center text-lg ${text}`}>
        <span className="group-hover:translate-x-1 transition-transform">→</span>
      </span>
    </Link>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function LandingPage() {
  const { mode } = useData()
  const local = mode === 'local'

  return (
    <div className="min-h-screen bg-canvas">
      <div className="max-w-5xl mx-auto px-6 sm:px-8">

        {/* ── Masthead ─────────────────────────────────────────────────────── */}
        <header className="flex items-center justify-between py-6 mb-12 sm:mb-16 border-b border-line">
          <div className="flex items-center gap-2.5">
            <svg className="w-5 h-5 text-ink" viewBox="0 0 128 128" aria-hidden="true">
              <polygon points="64,4 116,34 116,94 64,124 12,94 12,34" fill="none"
                stroke="currentColor" strokeWidth="8" strokeLinejoin="miter" />
              <polygon points="28,34 46,34 64,94 82,34 100,34 100,94 64,94 28,94" fill="currentColor" />
            </svg>
            <span className="font-mono text-xs font-medium tracking-[0.24em] uppercase text-ink">myne</span>
          </div>
          <p className="system-state hidden sm:inline-flex">
            Free &amp; open source
          </p>
        </header>

        {/* ── Hero: command on the left, the home folder on the right ──────── */}
        <section className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-x-14 gap-y-14 pb-20">
          <div>
            <p className="microlabel mb-5">Personal agent intelligence / Local monitor</p>
            <h1 className="font-display text-[2.6rem] sm:text-6xl lg:text-[3.4rem] font-semibold text-ink leading-[1.02] sm:leading-none tracking-[-0.055em] [text-wrap:balance] mb-6">
              Know how you <span className="text-claude">actually</span> work with AI.
            </h1>
            {mode !== 'checking' && (
              <p className="text-base sm:text-lg text-ink-dim leading-relaxed sm:leading-7 mb-8 lg:max-w-md">
                {local
                  ? 'Myne is running on this computer. Pick an agent to open its dashboard.'
                  : <>Myne starts on your computer, finds <code className="font-mono text-base">~/.claude</code>, <code className="font-mono text-base">~/.claude-*</code> and <code className="font-mono text-base">~/.codex</code> automatically, and opens your Claude Code and Codex dashboard in the browser.</>}
              </p>
            )}

            {mode === 'checking' ? (
              <div role="status" aria-label="Checking for Myne" className="w-5 h-5 border border-ink-dim border-t-transparent rounded-full animate-spin" />
            ) : local ? (
              <div className="space-y-3">
                <EntryPoint href="/claude" name="Claude Code" accent="claude" />
                <EntryPoint href="/codex" name="Codex" accent="codex" />
              </div>
            ) : (
              <CommandBlock />
            )}
          </div>

          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 mb-4">
              <p className="microlabel text-ink-dim whitespace-nowrap">Inside your home folder</p>
              <p className="microlabel text-[11px] text-ink flex items-center gap-5 whitespace-nowrap">
                <span className="flex items-center gap-2"><span className="w-[9px] h-[9px] bg-ink" aria-hidden="true" />Filled = read</span>
                <span className="flex items-center gap-2"><span className="w-[9px] h-[9px] border border-ink-dim" aria-hidden="true" />Never opened</span>
              </p>
            </div>
            <ul className="grid grid-cols-[1fr_auto] sm:grid-cols-[max-content_auto] sm:justify-between items-baseline gap-x-4 sm:gap-x-8 leading-[1.9] font-mono text-[11px] sm:text-[13px]">
              <li className="contents">
                <span className="text-ink font-medium">~</span>
                <span />
              </li>
              {TREE.map((row, i) => <TreeRow key={i} row={row} />)}
            </ul>

            <div className="mt-6 space-y-2 text-sm leading-relaxed lg:max-w-lg">
              <p className="text-ink">
                Myne reads these files locally and never changes them. Only your
                computer can reach the dashboard.
              </p>
              <p className="text-ink-dim">
                Myne sends usage analytics by default, including page views and session and token counts.
                Page URLs can include session IDs and encoded project paths. To turn analytics off, start Myne
                with <code className="font-mono text-[13px] text-ink">MYNE_TELEMETRY=0 npx <span className="whitespace-nowrap">@r16i-labs/myne</span></code> or
                set <code className="font-mono text-[13px] text-ink">DO_NOT_TRACK=1</code>.
              </p>
            </div>
          </div>
        </section>

        {/* ── What you'll see ──────────────────────────────────────────────── */}
        <section className="border-t border-line py-10 grid grid-cols-1 sm:grid-cols-[12rem_1fr] gap-x-14 gap-y-3 items-baseline mb-12">
          <p className="microlabel text-ink-dim">What you&apos;ll see</p>
          <p className="text-lg text-ink leading-relaxed max-w-3xl [text-wrap:pretty]">
            Sessions and how long they ran, token usage by model, tool and MCP
            usage, the shell commands you repeat, a breakdown by project, and
            charts of your activity by hour.
          </p>
        </section>

        {/* ── Footer ───────────────────────────────────────────────────────── */}
        <footer className="border-t border-line py-8 flex items-center justify-between">
          <span className="font-mono text-xs text-ink-dim">MIT License</span>
          <span className="font-mono text-xs text-ink-dim">Built by r16i labs</span>
        </footer>

      </div>
    </div>
  )
}
