'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import { useData } from '@/contexts/DataContext'
import { formatNumber } from '@/lib/utils'
import { formatDistanceToNow } from 'date-fns'

function relativeTime(unixSec: number): string {
  try {
    return formatDistanceToNow(new Date(unixSec * 1000), { addSuffix: true })
  } catch {
    return '—'
  }
}

export default function CodexProjectsPage() {
  const { codex } = useData()

  const projects = useMemo(() => {
    const sessions = codex.data?.sessions ?? []
    const map = new Map<string, {
      cwd: string
      projectName: string
      sessions: number
      totalTokens: number
      lastActive: number
      models: Set<string>
    }>()
    for (const s of sessions) {
      const ex = map.get(s.cwd)
      if (ex) {
        ex.sessions++
        ex.totalTokens += s.tokensUsed
        if (s.createdAt > ex.lastActive) ex.lastActive = s.createdAt
        if (s.model) ex.models.add(s.model)
      } else {
        map.set(s.cwd, {
          cwd: s.cwd,
          projectName: s.projectName,
          sessions: 1,
          totalTokens: s.tokensUsed,
          lastActive: s.createdAt,
          models: new Set(s.model ? [s.model] : []),
        })
      }
    }
    return Array.from(map.values()).sort((a, b) => b.lastActive - a.lastActive)
  }, [codex.data?.sessions])

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="font-display text-3xl text-ink">Projects</h1>
        <p className="text-sm text-ink-dim mt-1">
          <span className="font-mono tabular-nums">{projects.length}</span> project{projects.length !== 1 ? 's' : ''}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {projects.map(p => (
          <Link
            key={p.cwd}
            href={`/codex/projects/${encodeURIComponent(p.cwd)}`}
            className="block card p-5 hover:border-codex/40 transition-colors group"
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink-dim group-hover:text-ink transition-colors">{p.projectName}</p>
                <p className="text-xs text-ink-faint font-mono mt-0.5 truncate" title={p.cwd}>
                  {p.cwd.replace(/^\/Users\/[^/]+/, '~')}
                </p>
              </div>
              <span className="text-xs text-ink-faint font-mono tabular-nums flex-shrink-0">
                {relativeTime(p.lastActive)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="microlabel">Sessions</p>
                <p className="mt-1.5 font-mono text-lg text-ink tabular-nums">{p.sessions}</p>
              </div>
              <div>
                <p className="microlabel">Tokens</p>
                <p className="mt-1.5 font-mono text-lg text-ink tabular-nums">{formatNumber(p.totalTokens)}</p>
              </div>
            </div>

            {p.models.size > 0 && (
              <div className="mt-3 flex gap-1.5 flex-wrap">
                {Array.from(p.models).map(m => (
                  <span key={m} className="font-mono text-[11px] px-1.5 py-0.5 rounded border bg-codex/10 text-codex border-codex/25">
                    {m || 'gpt-4o'}
                  </span>
                ))}
              </div>
            )}
          </Link>
        ))}
      </div>
    </div>
  )
}
