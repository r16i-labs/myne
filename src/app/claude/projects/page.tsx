'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import { useData } from '@/contexts/DataContext'
import { formatNumber, formatRelativeTime, projectDisplayName, shortModelName, modelBadgeClass } from '@/lib/utils'

export default function ClaudeProjectsPage() {
  const { claudeView } = useData()

  const projects = useMemo(() => {
    const sessions = claudeView?.sessions ?? []
    const map = new Map<string, {
      slug: string; displayPath: string; sessions: number
      inputTokens: number; outputTokens: number; totalToolCalls: number
      lastActive: string; models: Set<string>
    }>()
    for (const s of sessions) {
      const ex = map.get(s.projectSlug)
      if (ex) {
        ex.sessions++
        ex.inputTokens += s.inputTokens
        ex.outputTokens += s.outputTokens
        ex.totalToolCalls += s.totalToolCalls
        if (s.startTime > ex.lastActive) ex.lastActive = s.startTime
        s.models.forEach(m => ex.models.add(m))
      } else {
        map.set(s.projectSlug, { slug: s.projectSlug, displayPath: s.projectPath, sessions: 1, inputTokens: s.inputTokens, outputTokens: s.outputTokens, totalToolCalls: s.totalToolCalls, lastActive: s.startTime, models: new Set(s.models) })
      }
    }
    return Array.from(map.values()).sort((a, b) => new Date(b.lastActive).getTime() - new Date(a.lastActive).getTime())
  }, [claudeView?.sessions])

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="font-display text-3xl text-ink">Projects</h1>
        <p className="text-sm text-ink-dim mt-1"><span className="font-mono tabular-nums">{projects.length}</span> projects</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {projects.map(p => {
          const totalTokens = p.inputTokens + p.outputTokens
          return (
            <Link key={p.slug} href={`/claude/projects/${encodeURIComponent(p.slug)}`}
              className="card p-5 hover:border-line-strong transition-colors group">
              <div className="flex items-start justify-between gap-3 mb-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    {p.slug.startsWith('cowork:') && (
                      <span className="flex-shrink-0 font-mono text-[11px] px-1.5 py-0.5 rounded border bg-cowork/10 text-cowork border-cowork/25">Cowork</span>
                    )}
                    <p className="text-sm font-medium text-ink-dim group-hover:text-ink transition-colors truncate">{projectDisplayName(p.displayPath)}</p>
                  </div>
                  <p className="text-xs text-ink-faint font-mono mt-0.5 truncate" title={p.displayPath}>{p.displayPath}</p>
                </div>
                <span className="text-xs text-ink-faint font-mono flex-shrink-0">{formatRelativeTime(p.lastActive)}</span>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div><p className="microlabel">Sessions</p><p className="mt-1.5 font-mono text-lg text-ink tabular-nums">{p.sessions}</p></div>
                <div><p className="microlabel">Tokens</p><p className="mt-1.5 font-mono text-lg text-ink tabular-nums">{formatNumber(totalTokens)}</p></div>
                <div><p className="microlabel">Tool calls</p><p className="mt-1.5 font-mono text-lg text-ink tabular-nums">{formatNumber(p.totalToolCalls)}</p></div>
              </div>
              {p.models.size > 0 && (
                <div className="mt-3 flex gap-1.5 flex-wrap">
                  {Array.from(p.models).map(m => (
                    <span key={m} className={`font-mono text-[11px] px-1.5 py-0.5 rounded border ${modelBadgeClass(m)}`}>
                      {shortModelName(m)}
                    </span>
                  ))}
                </div>
              )}
            </Link>
          )
        })}
      </div>
    </div>
  )
}
