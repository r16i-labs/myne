'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import type { CodexSession } from '@/lib/types'
import { formatNumber } from '@/lib/utils'
import { formatDistanceToNow } from 'date-fns'

interface SessionsResponse {
  sessions: CodexSession[]
  total: number
  offset: number
  limit: number
}

function relativeTime(unixSec: number): string {
  return formatDistanceToNow(new Date(unixSec * 1000), { addSuffix: true })
}

function projectShortName(cwd: string): string {
  const parts = cwd.replace(/^\/Users\/[^/]+\//, '~/').split('/')
  return parts[parts.length - 1] || cwd
}

function formatDurationMs(ms: number): string {
  if (ms < 60_000) return `${Math.round(ms / 1000)}s`
  const mins = Math.floor(ms / 60_000)
  if (mins < 60) return `${mins}m`
  return `${Math.floor(mins / 60)}h ${mins % 60}m`
}

export default function CodexSessionsPage() {
  const [data, setData] = useState<SessionsResponse | null>(null)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [debouncedSearch, setDebouncedSearch] = useState('')

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300)
    return () => clearTimeout(timer)
  }, [search])

  const fetchSessions = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({ limit: '100' })
    if (debouncedSearch) params.set('search', debouncedSearch)
    try {
      const res = await fetch(`/api/codex/sessions?${params}`)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const json = await res.json()
      if ('sessions' in json) setData(json)
    } catch (err) {
      console.error('Failed to fetch Codex sessions', err)
    } finally {
      setLoading(false)
    }
  }, [debouncedSearch])

  useEffect(() => {
    fetchSessions()
  }, [fetchSessions])

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-slate-100">Sessions</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {data ? `${data.total} sessions across all projects` : 'Loading...'}
          </p>
        </div>
      </div>

      <div className="mb-6">
        <div className="relative max-w-md">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500"
            fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="Search sessions..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500/30"
          />
          {search && (
            <button onClick={() => setSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300">
              ✕
            </button>
          )}
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        {loading ? (
          <div className="py-16 text-center">
            <div className="inline-block w-6 h-6 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-sm text-slate-500 mt-3">Loading sessions...</p>
          </div>
        ) : !data?.sessions?.length ? (
          <div className="py-12 text-center text-slate-500 text-sm">No sessions found</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-800">
                  {['Project', 'First message', 'When', 'Model', 'Turns', 'Compactions', 'Tokens', 'Duration'].map(h => (
                    <th key={h} className={`py-3 px-4 text-xs font-medium text-slate-500 uppercase tracking-wider ${['Turns', 'Compactions', 'Tokens', 'Duration'].includes(h) ? 'text-right' : 'text-left'}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {data.sessions.map(session => (
                  <tr
                    key={session.id}
                    className="hover:bg-slate-800/40 transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-4">
                      <Link href={`/codex/sessions/${session.id}`} className="block">
                        <span className="text-green-400/80 text-xs font-mono">
                          {projectShortName(session.cwd)}
                        </span>
                        {session.gitBranch && (
                          <span className="text-xs text-slate-600 font-mono block mt-0.5">
                            {session.gitBranch}
                          </span>
                        )}
                      </Link>
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      <Link href={`/codex/sessions/${session.id}`} className="block">
                        <p className="text-slate-300 line-clamp-1">
                          {session.firstUserMessage || (
                            <span className="text-slate-600 italic">empty session</span>
                          )}
                        </p>
                      </Link>
                    </td>
                    <td className="py-3 px-4 text-slate-500 whitespace-nowrap text-xs">
                      {relativeTime(session.createdAt)}
                    </td>
                    <td className="py-3 px-4">
                      <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-green-900/40 text-green-300">
                        {session.model}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-400 tabular-nums text-right">
                      {session.userTurns}
                    </td>
                    <td className="py-3 px-4 tabular-nums text-right text-slate-400">
                      {session.compactions > 0 ? session.compactions : (
                        <span className="text-slate-700">—</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-400 tabular-nums text-right">
                      {formatNumber(session.tokensUsed)}
                    </td>
                    <td className="py-3 px-4 text-slate-500 text-xs whitespace-nowrap text-right">
                      {formatDurationMs(session.durationMs)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
