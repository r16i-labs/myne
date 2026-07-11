'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { useData } from '@/contexts/DataContext'
import CoworkHelp from './CoworkHelp'

interface NavItem {
  href: string
  label: string
  icon: React.ReactNode
}

interface SidebarProps {
  basePath: string
  agent: 'claude' | 'codex'
}

// Cowork data lives under ~/Library, which Chrome's File System Access API
// hard-blocks ("system files"), so it can't be connected from the browser yet.
// Parser + merged-view wiring stay in place; flip this to re-enable the UI once
// a data bridge (export script / local backend) exists.
const COWORK_ENABLED = true

const CLAUDE_ITEMS: NavItem[] = [
  {
    href: '',
    label: 'Dashboard',
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
      </svg>
    ),
  },
  {
    href: '/sessions',
    label: 'Sessions',
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
      </svg>
    ),
  },
  {
    href: '/projects',
    label: 'Projects',
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
      </svg>
    ),
  },
  {
    href: '/tools',
    label: 'Tools & MCPs',
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    ),
  },
  {
    href: '/analytics',
    label: 'Analytics',
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
      </svg>
    ),
  },
  {
    href: '/commands',
    label: 'Commands',
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 9l3 3-3 3m5 0h3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
    ),
  },
]

const CODEX_ITEMS: NavItem[] = [
  {
    href: '',
    label: 'Dashboard',
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
      </svg>
    ),
  },
  {
    href: '/sessions',
    label: 'Sessions',
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
      </svg>
    ),
  },
  {
    href: '/projects',
    label: 'Projects',
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
      </svg>
    ),
  },
  {
    href: '/tools',
    label: 'Tools',
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    ),
  },
  {
    href: '/analytics',
    label: 'Analytics',
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
      </svg>
    ),
  },
  {
    href: '/commands',
    label: 'Commands',
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 9l3 3-3 3m5 0h3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
    ),
  },
]

function formatLastUpdated(d: Date): string {
  const diffHours = (Date.now() - d.getTime()) / (1000 * 60 * 60)
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  if (diffHours < 24) return time
  const date = d.toLocaleDateString([], { month: 'short', day: 'numeric' })
  return `${date}, ${time}`
}

export default function Sidebar({ basePath, agent }: SidebarProps) {
  const pathname = usePathname()
  const { claude, codex, cowork, refreshClaude, refreshCodex, connectCowork, disconnectCowork } = useData()
  const items = agent === 'claude' ? CLAUDE_ITEMS : CODEX_ITEMS

  const state = agent === 'claude' ? claude : codex
  const refresh = agent === 'claude' ? refreshClaude : refreshCodex

  // Which Cowork helper modal is open, if any.
  const [coworkHelp, setCoworkHelp] = useState<'connect' | 'refresh' | null>(null)

  // Refresh reloads the connected sources; Cowork data is a manual local copy,
  // so remind the user to re-sync it after refreshing.
  const handleRefresh = () => {
    refresh()
    if (COWORK_ENABLED && agent === 'claude' && cowork.handle) setCoworkHelp('refresh')
  }

  const accentColor = agent === 'claude' ? 'bg-blue-600' : 'bg-green-600'
  const activeColor =
    agent === 'claude'
      ? 'bg-blue-600/20 text-blue-400'
      : 'bg-green-600/20 text-green-400'

  return (
    <aside className="fixed left-0 top-0 h-full w-56 bg-slate-900 border-r border-slate-800 flex flex-col z-10">
      {/* Brand + agent switcher */}
      <div className="px-4 py-4 border-b border-slate-800 space-y-3">
        {/* Myne logo mark — links to homepage */}
        <Link href="/" className="flex items-center gap-2 group w-fit">
          <svg
            className="w-5 h-5 text-slate-500 group-hover:text-slate-400 transition-colors"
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
          <span className="text-xs font-medium text-slate-600 group-hover:text-slate-400 transition-colors tracking-wide">
            myne
          </span>
        </Link>

        {/* Agent switcher */}
        <div className="flex gap-1.5">
          <Link
            href="/claude"
            className={`flex-1 text-center py-1.5 rounded-md text-xs font-medium transition-colors ${
              agent === 'claude'
                ? 'bg-blue-600/20 text-blue-400 border border-blue-700/40'
                : 'text-slate-500 hover:text-slate-300 hover:bg-slate-800'
            }`}
          >
            Claude
          </Link>
          <Link
            href="/codex"
            className={`flex-1 text-center py-1.5 rounded-md text-xs font-medium transition-colors ${
              agent === 'codex'
                ? 'bg-green-600/20 text-green-400 border border-green-700/40'
                : 'text-slate-500 hover:text-slate-300 hover:bg-slate-800'
            }`}
          >
            Codex
          </Link>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-0.5">
        {items.map(item => {
          const fullHref = `${basePath}${item.href}`
          const isActive =
            item.href === ''
              ? pathname === basePath || pathname === `${basePath}/`
              : pathname.startsWith(fullHref)
          return (
            <Link
              key={fullHref}
              href={fullHref}
              className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors ${
                isActive
                  ? `${activeColor} font-medium`
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
              }`}
            >
              {item.icon}
              {item.label}
            </Link>
          )
        })}
      </nav>

      {/* Cowork connect — Claude view only (additive second data source) */}
      {COWORK_ENABLED && agent === 'claude' && (
        <div className="px-4 py-3 border-t border-slate-800">
          {cowork.handle ? (
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-violet-400 flex-shrink-0" />
                <span className="text-xs text-violet-300/90 truncate">
                  Cowork{cowork.loading ? '…' : ` · ${cowork.data?.sessions.length ?? 0}`}
                </span>
              </div>
              <button
                onClick={disconnectCowork}
                title="Disconnect Cowork data"
                className="flex-shrink-0 text-xs text-slate-600 hover:text-slate-400 transition-colors"
              >
                Disconnect
              </button>
            </div>
          ) : (
            <button
              onClick={() => setCoworkHelp('connect')}
              title="Connect Cowork data (copied out of ~/Library)"
              className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium text-violet-300 bg-violet-600/15 border border-violet-700/40 hover:bg-violet-600/25 transition-colors"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Connect Cowork data
            </button>
          )}
        </div>
      )}

      {/* Footer — refresh + last updated */}
      <div className="px-4 py-3 border-t border-slate-800">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs text-slate-600 leading-none">Last updated</p>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              {state.lastUpdated ? formatLastUpdated(state.lastUpdated) : '—'}
            </p>
          </div>
          <button
            onClick={handleRefresh}
            disabled={state.loading}
            title="Refresh data"
            className="flex-shrink-0 p-1.5 rounded-md text-slate-500 hover:text-slate-300 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <svg
              className={`w-4 h-4 ${state.loading ? 'animate-spin' : ''}`}
              fill="none" stroke="currentColor" viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>
        </div>
      </div>

      {coworkHelp && (
        <CoworkHelp
          mode={coworkHelp}
          onClose={() => setCoworkHelp(null)}
          onSelectFolder={() => {
            setCoworkHelp(null)
            connectCowork()
          }}
        />
      )}
    </aside>
  )
}
