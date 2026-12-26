'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useData } from '@/contexts/DataContext'

interface NavItem {
  href: string
  label: string
}

interface SidebarProps {
  basePath: string
  agent: 'claude' | 'codex'
}

const NAV_ITEMS: { claude: NavItem[]; codex: NavItem[] } = {
  claude: [
    { href: '', label: 'Dashboard' },
    { href: '/sessions', label: 'Sessions' },
    { href: '/projects', label: 'Projects' },
    { href: '/tools', label: 'Tools & MCPs' },
    { href: '/analytics', label: 'Analytics' },
    { href: '/commands', label: 'Commands' },
  ],
  codex: [
    { href: '', label: 'Dashboard' },
    { href: '/sessions', label: 'Sessions' },
    { href: '/projects', label: 'Projects' },
    { href: '/tools', label: 'Tools' },
    { href: '/analytics', label: 'Analytics' },
    { href: '/commands', label: 'Commands' },
  ],
}

function formatLastUpdated(d: Date): string {
  const diffHours = (Date.now() - d.getTime()) / (1000 * 60 * 60)
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  if (diffHours < 24) return time
  const date = d.toLocaleDateString([], { month: 'short', day: 'numeric' })
  return `${date}, ${time}`
}

export default function Sidebar({ basePath, agent }: SidebarProps) {
  const pathname = usePathname()
  const {
    claude, codex, cowork, refreshClaude, refreshCodex,
    claudeSources, claudeFilter, setClaudeFilter,
    includeAutomations, setIncludeAutomations, automationCounts,
  } = useData()
  const items = NAV_ITEMS[agent]

  const state = agent === 'claude' ? claude : codex
  const refresh = agent === 'claude' ? refreshClaude : refreshCodex

  // Full literals — Tailwind JIT cannot see interpolated class names.
  const accentText = agent === 'claude' ? 'text-claude' : 'text-codex'
  const accentBar = agent === 'claude' ? 'bg-claude' : 'bg-codex'

  return (
    <aside className="app-sidebar fixed left-0 top-0 h-full w-56 bg-raised border-r border-line flex flex-col z-10">
      {/* Brand + agent switcher */}
      <div className="px-4 pt-5 pb-4 border-b border-line space-y-4">
        {/* Myne logo mark — links to homepage */}
        <Link href="/" className="flex items-center gap-2 group w-fit">
          <svg
            className="w-4 h-4 text-ink-faint group-hover:text-ink-dim transition-colors"
            viewBox="0 0 128 128"
            aria-hidden="true"
          >
            <polygon
              points="64,4 116,34 116,94 64,124 12,94 12,34"
              fill="none"
              stroke="currentColor"
              strokeWidth="8"
              strokeLinejoin="miter"
            />
            <polygon
              points="28,34 46,34 64,94 82,34 100,34 100,94 64,94 28,94"
              fill="currentColor"
            />
          </svg>
          <span className="font-mono text-[11px] font-medium tracking-[0.22em] uppercase text-ink group-hover:text-ink-dim transition-colors">
            myne
          </span>
          <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-ink-faint border border-line px-1.5 py-0.5">
            local
          </span>
        </Link>

        {/* Agent switcher */}
        <div className="grid grid-cols-2 border border-line rounded overflow-hidden">
          <Link
            href="/claude"
            className={`text-center py-1.5 font-mono text-[11px] uppercase tracking-[0.1em] transition-colors ${
              agent === 'claude'
                ? 'bg-overlay text-claude'
                : 'text-ink-faint hover:text-ink-dim hover:bg-overlay/50'
            }`}
          >
            Claude
          </Link>
          <Link
            href="/codex"
            className={`text-center py-1.5 font-mono text-[11px] uppercase tracking-[0.1em] border-l border-line transition-colors ${
              agent === 'codex'
                ? 'bg-overlay text-codex'
                : 'text-ink-faint hover:text-ink-dim hover:bg-overlay/50'
            }`}
          >
            Codex
          </Link>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 py-4">
        {items.map((item, i) => {
          const fullHref = `${basePath}${item.href}`
          const isActive =
            item.href === ''
              ? pathname === basePath || pathname === `${basePath}/`
              : pathname.startsWith(fullHref)
          return (
            <Link
              key={fullHref}
              href={fullHref}
              className={`relative flex items-center gap-3 pl-5 pr-4 py-2 text-sm transition-colors ${
                isActive
                  ? `${accentText} bg-overlay/60`
                  : 'text-ink-dim hover:text-ink hover:bg-overlay/40'
              }`}
            >
              {isActive && <span className={`absolute left-0 top-0 bottom-0 w-0.5 ${accentBar}`} />}
              <span className="font-mono text-[10px] text-ink-faint tabular-nums w-4">
                {String(i + 1).padStart(2, '0')}
              </span>
              {item.label}
            </Link>
          )
        })}
      </nav>

      {/* Source filter — Claude view only. Lists ~/.claude plus any extra
          subscription folders; the selection scopes every /claude page. */}
      {agent === 'claude' && claude.handle && (
        <div className="mobile-sidebar-extra px-4 py-3 border-t border-line">
          <p className="microlabel mb-2">Source</p>
          <div className="space-y-0.5">
            {(claudeSources.length > 1 || cowork.handle) && (
              <button
                onClick={() => setClaudeFilter('all')}
                className={`w-full text-left px-2 py-1 rounded text-xs font-mono transition-colors ${
                  claudeFilter === 'all' ? 'bg-overlay text-claude' : 'text-ink-faint hover:text-ink-dim hover:bg-overlay/50'
                }`}
              >
                All
              </button>
            )}
            {claudeSources.map(src => (
              <div key={src.id} className="group flex items-center gap-1">
                <button
                  onClick={() => setClaudeFilter(src.id)}
                  className={`flex-1 min-w-0 text-left px-2 py-1 rounded text-xs font-mono truncate transition-colors ${
                    claudeFilter === src.id ? 'bg-overlay text-claude' : 'text-ink-dim hover:text-ink hover:bg-overlay/50'
                  }`}
                >
                  {src.name}
                  <span className="text-ink-faint">{src.count === null ? ' · …' : ` · ${src.count}`}</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Automations toggle — scheduled tasks and headless runs. Scopes every
          page of both agents; only shown when there's something to toggle. */}
      {state.handle && automationCounts[agent] > 0 && (
        <div className="mobile-sidebar-extra px-4 py-3 border-t border-line">
          <button
            role="switch"
            aria-checked={includeAutomations}
            onClick={() => setIncludeAutomations(!includeAutomations)}
            title="Include scheduled tasks and headless runs (claude -p, codex exec)"
            className="w-full flex items-center justify-between gap-2 text-xs font-mono text-ink-dim hover:text-ink transition-colors"
          >
            <span className="truncate">
              Automations<span className="text-ink-faint"> · {automationCounts[agent]}</span>
            </span>
            <span className={`flex-shrink-0 w-3 h-3 rounded-sm border flex items-center justify-center ${
              includeAutomations ? (agent === 'claude' ? 'border-claude' : 'border-codex') : 'border-line-strong'
            }`}>
              {includeAutomations && <span className={`w-1.5 h-1.5 ${agent === 'claude' ? 'bg-claude' : 'bg-codex'}`} />}
            </span>
          </button>
        </div>
      )}

      {agent === 'claude' && cowork.handle && (
        <div className="mobile-sidebar-extra px-4 py-3 border-t border-line flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-cowork" />
          <span className="text-xs font-mono text-cowork">
            Cowork{cowork.loading ? '…' : ` · ${cowork.data?.sessions.length ?? 0}`}
          </span>
        </div>
      )}

      {/* Footer — refresh + last updated */}
      <div className="mobile-sidebar-extra px-4 py-3 border-t border-line">
        <div className="system-state mb-3">
          <span className="live-pulse w-1.5 h-1.5 flex-shrink-0" />
          Local source online
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="microlabel">Updated</p>
            <p className="text-xs text-ink-dim font-mono mt-1 tabular-nums">
              {state.lastUpdated ? formatLastUpdated(state.lastUpdated) : '—'}
            </p>
          </div>
          <button
            onClick={refresh}
            disabled={state.loading}
            title="Refresh data"
            className="flex-shrink-0 p-1.5 rounded border border-line text-ink-faint hover:text-ink hover:border-line-strong disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <svg
              className={`w-3.5 h-3.5 ${state.loading ? 'animate-spin' : ''}`}
              fill="none" stroke="currentColor" viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>
        </div>
      </div>
    </aside>
  )
}
