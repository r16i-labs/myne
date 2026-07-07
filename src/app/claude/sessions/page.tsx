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
          <h1 className="text-xl font-semibold text-slate-100">Sessions</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {sessions.length} sessions{search ? ' (filtered)' : ' across all projects'}
          </p>
        </div>
      </div>

      <div className="mb-6 flex items-center gap-3 flex-wrap">
        <div className="relative max-w-md flex-1 min-w-64">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="Search sessions..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/30"
          />
          {search && (
            <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300">✕</button>
          )}
        </div>
        {hasCowork && (
          <div className="flex gap-0.5 bg-slate-800/70 rounded-lg p-0.5">
            {(['all', 'code', 'cowork'] as const).map(f => (
              <button
                key={f}
                onClick={() => setSourceFilter(f)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  sourceFilter === f ? 'bg-slate-700 text-slate-200 shadow-sm' : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                {f === 'all' ? 'All' : f === 'code' ? 'Code' : 'Cowork'}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <SessionsTable sessions={sessions} showProject={true} basePath="/claude" />
      </div>
    </div>
  )
}
