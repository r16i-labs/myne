'use client'

import { useState, useMemo } from 'react'
import { useData } from '@/contexts/DataContext'
import SessionsTable from '@/components/SessionsTable'

type SourceFilter = 'all' | 'code' | 'cowork'

export default function ClaudeSessionsPage() {
  const { claudeView, cowork } = useData()
  const [search, setSearch] = useState('')
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all')

  const sessions = useMemo(() => {
    let all = claudeView?.sessions ?? []
    if (sourceFilter !== 'all') all = all.filter(s => s.source === sourceFilter)
    if (!search) return all
    const q = search.toLowerCase()
    return all.filter(s =>
      s.firstUserMessage.toLowerCase().includes(q) ||
      s.projectPath.toLowerCase().includes(q) ||
      s.id.toLowerCase().includes(q)
    )
  }, [claudeView?.sessions, search, sourceFilter])

  const hasCowork = !!cowork.handle

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-display text-3xl text-ink">Sessions</h1>
          <p className="text-sm text-ink-dim mt-1">
            <span className="font-mono tabular-nums">{sessions.length}</span> sessions{search ? ' (filtered)' : ' across all projects'}
          </p>
        </div>
      </div>

      <div className="mb-6 flex items-center gap-3 flex-wrap">
        <div className="relative max-w-md flex-1 min-w-64">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-faint" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            data-search-input
            placeholder="Search sessions..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 bg-card border border-line rounded px-3 py-1.5 text-sm text-ink placeholder:text-ink-faint focus:outline-none focus:border-line-strong"
          />
          {search && (
            <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-faint hover:text-ink transition-colors">✕</button>
          )}
        </div>
        {hasCowork && (
          <div className="flex border border-line rounded overflow-hidden">
            {(['all', 'code', 'cowork'] as const).map((f, i) => (
              <button
                key={f}
                onClick={() => setSourceFilter(f)}
                className={`px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.1em] transition-colors ${i > 0 ? 'border-l border-line' : ''} ${
                  sourceFilter === f ? 'bg-overlay text-claude' : 'text-ink-faint hover:text-ink-dim hover:bg-overlay/50'
                }`}
              >
                {f === 'all' ? 'All' : f === 'code' ? 'Code' : 'Cowork'}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="card overflow-hidden">
        <SessionsTable sessions={sessions} showProject={true} basePath="/claude" keyboardNav />
      </div>
    </div>
  )
}
