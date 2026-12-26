'use client'

import { useState, useMemo, useRef, useEffect } from 'react'
import Link from 'next/link'
import { OriginBadge } from '@/components/Automations'
import { useRouter } from 'next/navigation'
import { useData } from '@/contexts/DataContext'
import { formatNumber } from '@/lib/utils'
import { useListKeys } from '@/hooks/useListKeys'
import { formatDistanceToNow } from 'date-fns'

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
  const { codex } = useData()
  const router = useRouter()
  const [search, setSearch] = useState('')

  const sessions = useMemo(() => {
    const all = codex.data?.sessions ?? []
    if (!search) return all
    const q = search.toLowerCase()
    return all.filter(s =>
      s.firstUserMessage.toLowerCase().includes(q) ||
      s.projectName.toLowerCase().includes(q) ||
      s.cwd.toLowerCase().includes(q)
    )
  }, [codex.data?.sessions, search])

  const rowRefs = useRef<(HTMLTableRowElement | null)[]>([])
  const selected = useListKeys(sessions.length, i => router.push(`/codex/sessions/${sessions[i].id}`))
  useEffect(() => {
    if (selected >= 0) rowRefs.current[selected]?.scrollIntoView({ block: 'nearest' })
  }, [selected])

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-display text-3xl text-ink">Sessions</h1>
          <p className="text-sm text-ink-dim mt-1">
            <span className="font-mono tabular-nums">{sessions.length}</span> session{sessions.length !== 1 ? 's' : ''}
            {search ? ` matching "${search}"` : ' across all projects'}
          </p>
        </div>
      </div>

      <div className="mb-6">
        <div className="relative max-w-md">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-faint"
            fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            data-search-input
            placeholder="Search sessions..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 bg-card border border-line rounded-sm px-3 py-1.5 text-sm text-ink placeholder:text-ink-faint focus:outline-hidden focus:border-line-strong"
          />
          {search && (
            <button onClick={() => setSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-faint hover:text-ink-dim transition-colors">
              ✕
            </button>
          )}
        </div>
      </div>

      <div className="card overflow-hidden">
        {sessions.length === 0 ? (
          <div className="py-12 text-center">
            <p className="microlabel">No sessions found</p>
            <p className="text-sm text-ink-dim mt-2">Try a different search term</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line bg-raised">
                  {['Project', 'First message', 'When', 'Model', 'Turns', 'Compactions', 'Tokens', 'Agent time'].map(h => (
                    <th key={h} className={`py-3 px-4 microlabel font-normal ${['Turns', 'Compactions', 'Tokens', 'Agent time'].includes(h) ? 'text-right' : 'text-left'}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {sessions.map((session, i) => (
                  <tr
                    key={session.id}
                    ref={el => { rowRefs.current[i] = el }}
                    className={`transition-colors cursor-pointer ${i === selected ? 'bg-overlay' : 'hover:bg-overlay/60'}`}
                  >
                    <td className="py-3 px-4">
                      <Link href={`/codex/sessions/${session.id}`} className="block">
                        <span className="text-codex text-xs font-mono">
                          {projectShortName(session.cwd)}
                        </span>
                        {session.gitBranch && (
                          <span className="text-xs text-ink-faint font-mono block mt-0.5">
                            {session.gitBranch}
                          </span>
                        )}
                      </Link>
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      <Link href={`/codex/sessions/${session.id}`} className="flex items-center gap-2">
                        <OriginBadge origin={session.origin} />
                        <p className="text-ink-dim line-clamp-1">
                          {session.firstUserMessage || (
                            <span className="text-ink-faint italic">empty session</span>
                          )}
                        </p>
                      </Link>
                    </td>
                    <td className="py-3 px-4 text-ink-faint font-mono tabular-nums whitespace-nowrap text-xs">
                      {relativeTime(session.createdAt)}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-sm border bg-codex/10 text-codex border-codex/25">
                        {session.model}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-ink-dim font-mono tabular-nums text-right">
                      {session.userTurns}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right text-ink-dim">
                      {session.compactions > 0 ? session.compactions : (
                        <span className="text-ink-faint">—</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-ink-dim font-mono tabular-nums text-right">
                      {formatNumber(session.tokensUsed)}
                    </td>
                    <td className="py-3 px-4 text-ink-faint font-mono tabular-nums text-xs whitespace-nowrap text-right">
                      {formatDurationMs(session.activeMs)}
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
