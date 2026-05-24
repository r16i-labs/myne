import type { ReactNode } from 'react'
import Link from 'next/link'

// ─── Icon components ──────────────────────────────────────────────────────────

function LockIcon() {
  return (
    <svg className="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
        d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
    </svg>
  )
}

function ActivityIcon() {
  return (
    <svg className="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
        d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
    </svg>
  )
}

function AgentsIcon() {
  return (
    <svg className="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
        d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
    </svg>
  )
}

function ShieldIcon() {
  return (
    <svg className="w-6 h-6 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
        d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
    </svg>
  )
}

function ClockIcon() {
  return (
    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
        d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  )
}

function ZapIcon() {
  return (
    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
    </svg>
  )
}

function ToolIcon() {
  return (
    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
        d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  )
}

function TerminalIcon() {
  return (
    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
        d="M8 9l3 3-3 3m5 0h3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
  )
}

function FolderIcon() {
  return (
    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
        d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z" />
    </svg>
  )
}

function ChartIcon() {
  return (
    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
        d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z" />
    </svg>
  )
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function ValueCard({ icon, title, description }: {
  icon: ReactNode
  title: string
  description: string
}) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
      <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center mb-4">
        {icon}
      </div>
      <h3 className="font-semibold text-slate-100 mb-2">{title}</h3>
      <p className="text-sm text-slate-500 leading-relaxed">{description}</p>
    </div>
  )
}

function StepCard({ number, title, description }: {
  number: number
  title: string
  description: string
}) {
  return (
    <div className="flex flex-col items-center text-center">
      <div className="w-10 h-10 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-300 font-semibold text-sm mb-4 flex-shrink-0 z-10">
        {number}
      </div>
      <h3 className="font-medium text-slate-100 mb-2 text-sm">{title}</h3>
      <p className="text-sm text-slate-500 leading-relaxed">{description}</p>
    </div>
  )
}

function FeatureChip({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <div className="flex items-center gap-3 bg-slate-900 border border-slate-800 rounded-xl px-4 py-3">
      <span className="text-slate-500 flex-shrink-0">{icon}</span>
      <span className="text-sm text-slate-400">{label}</span>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#0b0f1a]">

      {/* ── Hero ─────────────────────────────────────────────────────────────── */}
      <section className="flex flex-col items-center justify-center pt-24 pb-16 px-8 text-center">
        {/* logo-horizontal.svg inlined so currentColor inherits text-slate-100 */}
        <svg
          className="h-14 text-slate-100 mb-8"
          viewBox="0 0 240 80"
          role="img"
          aria-label="Myne"
        >
          <polygon
            points="40,6 69,23 69,57 40,74 11,57 11,23"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinejoin="miter"
          />
          <polygon
            points="23,23 32,23 40,57 48,23 57,23 57,57 40,57 23,57"
            fill="currentColor"
          />
          <text
            x="100"
            y="56"
            fontFamily="Inter, ui-sans-serif, system-ui, -apple-system, sans-serif"
            fontSize="48"
            fontWeight="600"
            letterSpacing="-0.03em"
            fill="currentColor"
          >
            myne
          </text>
        </svg>

        <h1 className="text-4xl sm:text-5xl font-bold text-slate-100 tracking-tight mb-5 max-w-2xl leading-tight">
          Know how you actually<br className="hidden sm:block" /> use AI.
        </h1>

        <p className="text-lg text-slate-400 max-w-xl leading-relaxed mb-10">
          Myne turns your Claude Code and Codex CLI session data into a clear analytics
          dashboard — sessions, tokens, tools, commands, and more.
          Locally. Privately. Instantly.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-slate-500">
          <span className="bg-slate-900 border border-slate-800 rounded-full px-3 py-1">
            Chrome &amp; Edge only
          </span>
          <span className="bg-slate-900 border border-slate-800 rounded-full px-3 py-1">
            No account needed
          </span>
          <span className="bg-slate-900 border border-slate-800 rounded-full px-3 py-1">
            Free &amp; open source
          </span>
        </div>
      </section>

      {/* ── Value props ───────────────────────────────────────────────────────── */}
      <section className="px-8 pb-20 max-w-5xl mx-auto">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <ValueCard
            icon={<LockIcon />}
            title="100% local"
            description="All processing happens in your browser via the File System Access API. Your session data never touches a server."
          />
          <ValueCard
            icon={<ActivityIcon />}
            title="Live + historical"
            description="See active sessions in real time alongside your full history — token spend, tool usage, and daily patterns over time."
          />
          <ValueCard
            icon={<AgentsIcon />}
            title="Claude Code & Codex"
            description="Unified dashboard for both Anthropic Claude Code and OpenAI Codex CLI session data, side by side."
          />
        </div>
      </section>

      {/* ── How it works ──────────────────────────────────────────────────────── */}
      <section className="px-8 pb-20 max-w-4xl mx-auto">
        <h2 className="text-base font-semibold text-slate-400 uppercase tracking-wider text-center mb-12">
          How it works
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-10 relative">
          {/* Connecting line — sm+ only */}
          <div className="hidden sm:block absolute top-5 left-[16%] right-[16%] h-px bg-slate-800" />
          <StepCard
            number={1}
            title="Open in Chrome or Edge"
            description="Navigate to myne.r16ilabs.com. No install, no extension, no account required."
          />
          <StepCard
            number={2}
            title="Grant folder access"
            description="Click 'Open monitor' and select your ~/.claude or ~/.codex folder. Your permission is remembered."
          />
          <StepCard
            number={3}
            title="See your analytics"
            description="Myne reads and parses your session files instantly. Refresh anytime to catch up."
          />
        </div>
      </section>

      {/* ── What you'll see ────────────────────────────────────────────────────── */}
      <section className="px-8 pb-20 max-w-4xl mx-auto">
        <h2 className="text-base font-semibold text-slate-400 uppercase tracking-wider text-center mb-8">
          What you&apos;ll see
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <FeatureChip icon={<ClockIcon />} label="Sessions & durations" />
          <FeatureChip icon={<ZapIcon />} label="Token usage & model breakdown" />
          <FeatureChip icon={<ToolIcon />} label="Tool & MCP server usage" />
          <FeatureChip icon={<TerminalIcon />} label="Shell command patterns" />
          <FeatureChip icon={<FolderIcon />} label="Project breakdowns" />
          <FeatureChip icon={<ChartIcon />} label="Hourly activity charts" />
        </div>
      </section>

      {/* ── Privacy callout ────────────────────────────────────────────────────── */}
      <section className="px-8 pb-20 max-w-2xl mx-auto">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center">
          <div className="w-12 h-12 rounded-2xl bg-slate-800 flex items-center justify-center mx-auto mb-5">
            <ShieldIcon />
          </div>
          <h3 className="text-base font-semibold text-slate-100 mb-3">
            Your data never leaves your browser
          </h3>
          <p className="text-sm text-slate-500 leading-relaxed max-w-sm mx-auto">
            Myne uses the browser&apos;s File System Access API to read your local session
            files directly — no uploads, no servers, no cloud sync. It is strictly
            read-only and never modifies your agent data.
          </p>
        </div>
      </section>

      {/* ── Agent selector ─────────────────────────────────────────────────────── */}
      <section className="px-8 pb-24 max-w-2xl mx-auto">
        <h2 className="text-base font-semibold text-slate-400 uppercase tracking-wider text-center mb-8">
          Get started
        </h2>
        <div className="grid grid-cols-2 gap-5">

          {/* Claude Code tile */}
          <Link
            href="/claude"
            className="group bg-slate-900 border border-slate-800 hover:border-blue-700/60 hover:bg-slate-800/60 rounded-2xl p-7 transition-all duration-200"
          >
            <div className="flex items-start gap-4 mb-6">
              <div className="w-12 h-12 rounded-xl bg-blue-600/20 border border-blue-700/40 flex items-center justify-center flex-shrink-0 group-hover:bg-blue-600/30 transition-colors">
                <svg className="w-6 h-6 text-blue-400" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm0 18c-4.411 0-8-3.589-8-8s3.589-8 8-8 8 3.589 8 8-3.589 8-8 8zm1-13h-2v6l5.25 3.15.75-1.23-4-2.37V7z" />
                </svg>
              </div>
              <div>
                <h2 className="text-lg font-semibold text-slate-100 group-hover:text-white transition-colors">
                  Claude Code
                </h2>
                <p className="text-sm text-slate-500 mt-0.5">Anthropic</p>
              </div>
            </div>
            <p className="text-sm text-slate-500 leading-relaxed mb-6">
              Session history, token usage, tool calls, MCP servers, and project breakdowns from{' '}
              <span className="font-mono text-slate-600">~/.claude</span>
            </p>
            <div className="flex items-center gap-2 text-sm text-blue-400 font-medium group-hover:gap-3 transition-all">
              <span>Open monitor</span>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </div>
          </Link>

          {/* Codex tile */}
          <Link
            href="/codex"
            className="group bg-slate-900 border border-slate-800 hover:border-green-700/60 hover:bg-slate-800/60 rounded-2xl p-7 transition-all duration-200"
          >
            <div className="flex items-start gap-4 mb-6">
              <div className="w-12 h-12 rounded-xl bg-green-600/20 border border-green-700/40 flex items-center justify-center flex-shrink-0 group-hover:bg-green-600/30 transition-colors">
                <svg className="w-6 h-6 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
                </svg>
              </div>
              <div>
                <h2 className="text-lg font-semibold text-slate-100 group-hover:text-white transition-colors">
                  Codex
                </h2>
                <p className="text-sm text-slate-500 mt-0.5">OpenAI</p>
              </div>
            </div>
            <p className="text-sm text-slate-500 leading-relaxed mb-6">
              Thread history, token usage, project activity, and model breakdowns from{' '}
              <span className="font-mono text-slate-600">~/.codex</span>
            </p>
            <div className="flex items-center gap-2 text-sm text-green-400 font-medium group-hover:gap-3 transition-all">
              <span>Open monitor</span>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </div>
          </Link>

        </div>
      </section>

      {/* ── Footer ────────────────────────────────────────────────────────────── */}
      <footer className="border-t border-slate-900 py-8 px-8">
        <div className="flex items-center justify-center gap-6 text-xs text-slate-600">
          <Link
            href="https://github.com/r16i-labs/myne"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-slate-400 transition-colors"
          >
            GitHub
          </Link>
          <span>MIT License</span>
          <span>Built by r16i labs</span>
        </div>
      </footer>

    </div>
  )
}
