import Link from 'next/link'

// ─── Sub-components ───────────────────────────────────────────────────────────

function AgentCard({ href, name, org, blurb, path, accent }: {
  href: string
  name: string
  org: string
  blurb: string
  path: string
  accent: 'claude' | 'codex'
}) {
  // Full literals — Tailwind JIT cannot see interpolated class names.
  const text = accent === 'claude' ? 'text-claude' : 'text-codex'
  const bar = accent === 'claude' ? 'bg-claude' : 'bg-codex'
  const hoverBorder = accent === 'claude' ? 'hover:border-claude/40' : 'hover:border-codex/40'

  return (
    <Link
      href={href}
      className={`group relative card p-7 text-left transition-colors duration-150 ${hoverBorder}`}
    >
      <span className={`absolute left-0 top-6 bottom-6 w-0.5 ${bar} opacity-60 group-hover:opacity-100 transition-opacity`} />
      <p className="microlabel mb-1">{org}</p>
      <h2 className="font-display text-2xl text-ink mb-4">{name}</h2>
      <p className="text-sm text-ink-dim leading-relaxed mb-6">
        {blurb} <span className="font-mono text-ink-faint">{path}</span>
      </p>
      <span className={`inline-flex items-center gap-2 text-sm font-mono ${text}`}>
        Open monitor
        <span className="group-hover:translate-x-1 transition-transform">→</span>
      </span>
    </Link>
  )
}

function LedgerRow({ index, title, description }: {
  index: string
  title: string
  description: string
}) {
  return (
    <div className="grid grid-cols-[3rem_1fr] sm:grid-cols-[4rem_16rem_1fr] gap-x-6 gap-y-1 py-5 border-t border-line items-baseline">
      <span className="font-mono text-sm text-ink-faint tabular-nums">{index}</span>
      <h3 className="text-sm font-medium text-ink">{title}</h3>
      <p className="col-start-2 sm:col-start-3 text-sm text-ink-dim leading-relaxed">{description}</p>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-canvas">
      <div className="max-w-4xl mx-auto px-8">

        {/* ── Masthead ─────────────────────────────────────────────────────── */}
        <header className="flex items-center justify-between pt-10 pb-24">
          <div className="flex items-center gap-2.5">
            <svg className="w-5 h-5 text-ink" viewBox="0 0 128 128" aria-hidden="true">
              <polygon points="64,4 116,34 116,94 64,124 12,94 12,34" fill="none"
                stroke="currentColor" strokeWidth="8" strokeLinejoin="miter" />
              <polygon points="28,34 46,34 64,94 82,34 100,34 100,94 64,94 28,94" fill="currentColor" />
            </svg>
            <span className="font-mono text-sm tracking-[0.2em] uppercase text-ink">myne</span>
          </div>
          <p className="microlabel hidden sm:block">Local · Private · Read-only</p>
        </header>

        {/* ── Hero ─────────────────────────────────────────────────────────── */}
        <section className="pb-20">
          <p className="microlabel mb-6 rise-in">AI session analytics — for your eyes only</p>
          <h1 className="font-display text-5xl sm:text-7xl text-ink leading-[1.05] tracking-tight mb-8 rise-in" style={{ animationDelay: '80ms' }}>
            Know how you <em className="text-claude">actually</em><br />use AI.
          </h1>
          <p className="text-lg text-ink-dim max-w-xl leading-relaxed mb-10 rise-in" style={{ animationDelay: '160ms' }}>
            Myne turns your Claude Code and Codex CLI session data into a clear
            analytics dashboard — sessions, tokens, tools, commands, and more.
            All parsed in your browser. Nothing leaves your machine.
          </p>

          <div className="flex flex-wrap gap-2 rise-in" style={{ animationDelay: '240ms' }}>
            <span className="font-mono text-[11px] text-ink-faint border border-line rounded px-2.5 py-1">no account</span>
            <span className="font-mono text-[11px] text-ink-faint border border-line rounded px-2.5 py-1">no install</span>
            <span className="font-mono text-[11px] text-ink-faint border border-line rounded px-2.5 py-1">free &amp; open source</span>
          </div>

          {/* ── Agent cards ─────────────────────────────────────────────────── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-14 rise-in" style={{ animationDelay: '320ms' }}>
            <AgentCard
              href="/claude"
              name="Claude Code"
              org="Anthropic"
              blurb="Session history, token usage, tool calls, MCP servers, and project breakdowns from"
              path="~/.claude"
              accent="claude"
            />
            <AgentCard
              href="/codex"
              name="Codex"
              org="OpenAI"
              blurb="Thread history, token usage, project activity, and model breakdowns from"
              path="~/.codex"
              accent="codex"
            />
          </div>
        </section>

        {/* ── How it works ─────────────────────────────────────────────────── */}
        <section className="pb-20">
          <p className="microlabel mb-2">How it works</p>
          <LedgerRow
            index="01"
            title="Open in Chrome or Edge"
            description="Navigate to myne.r16ilabs.com. No install, no extension, no account required."
          />
          <LedgerRow
            index="02"
            title="Grant folder access"
            description="Click 'Open monitor' and select your ~/.claude or ~/.codex folder. Your permission is remembered."
          />
          <LedgerRow
            index="03"
            title="See your analytics"
            description="Myne reads and parses your session files instantly. Refresh anytime to catch up."
          />
          <div className="border-t border-line" />
        </section>

        {/* ── What you'll see ──────────────────────────────────────────────── */}
        <section className="pb-20">
          <p className="microlabel mb-6">What you&apos;ll see</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 border-t border-l border-line">
            {[
              'Sessions & durations',
              'Token usage & models',
              'Tool & MCP usage',
              'Shell command patterns',
              'Project breakdowns',
              'Hourly activity charts',
            ].map(label => (
              <div key={label} className="border-b border-r border-line px-4 py-4">
                <span className="text-sm text-ink-dim">{label}</span>
              </div>
            ))}
          </div>
        </section>

        {/* ── Privacy note ─────────────────────────────────────────────────── */}
        <section className="pb-24">
          <div className="card p-8 sm:flex items-baseline gap-10">
            <p className="microlabel flex-shrink-0 mb-3 sm:mb-0">Privacy</p>
            <div>
              <h3 className="font-display text-xl text-ink mb-2">
                Your data never leaves your browser.
              </h3>
              <p className="text-sm text-ink-dim leading-relaxed max-w-lg">
                Myne uses the browser&apos;s File System Access API to read your local
                session files directly — no uploads, no servers, no cloud sync. It is
                strictly read-only and never modifies your agent data.
              </p>
            </div>
          </div>
        </section>

        {/* ── Footer ───────────────────────────────────────────────────────── */}
        <footer className="border-t border-line py-8 flex items-center justify-between">
          <span className="font-mono text-[11px] text-ink-faint">MIT License</span>
          <span className="font-mono text-[11px] text-ink-faint">Built by r16i labs</span>
        </footer>

      </div>
    </div>
  )
}
