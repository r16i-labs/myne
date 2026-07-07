'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import { useData } from '@/contexts/DataContext'
import { formatNumber, formatRelativeTime, projectDisplayName, shortModelName } from '@/lib/utils'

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
        <h1 className="text-xl font-semibold text-slate-100">Projects</h1>
        <p className="text-sm text-slate-500 mt-0.5">{projects.length} projects</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {projects.map(p => {
          const totalTokens = p.inputTokens + p.outputTokens
          return (
            <Link key={p.slug} href={`/claude/projects/${encodeURIComponent(p.slug)}`}
              className="bg-slate-900 border border-slate-800 rounded-xl p-5 hover:border-slate-600 hover:bg-slate-800/60 transition-all group">
              <div className="flex items-start justify-between gap-3 mb-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    {p.slug.startsWith('cowork:') && (
                      <span className="flex-shrink-0 text-xs px-1.5 py-0.5 rounded font-medium bg-violet-900/50 text-violet-300">Cowork</span>
                    )}
                    <p className="font-medium text-slate-200 group-hover:text-white transition-colors truncate">{projectDisplayName(p.displayPath)}</p>
                  </div>
                  <p className="text-xs text-slate-600 font-mono mt-0.5 truncate" title={p.displayPath}>{p.displayPath}</p>
                </div>
                <span className="text-xs text-slate-500 flex-shrink-0">{formatRelativeTime(p.lastActive)}</span>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div><p className="text-xs text-slate-600 mb-1">Sessions</p><p className="text-lg font-bold text-slate-200 tabular-nums">{p.sessions}</p></div>
                <div><p className="text-xs text-slate-600 mb-1">Tokens</p><p className="text-lg font-bold text-slate-200 tabular-nums">{formatNumber(totalTokens)}</p></div>
                <div><p className="text-xs text-slate-600 mb-1">Tool calls</p><p className="text-lg font-bold text-slate-200 tabular-nums">{formatNumber(p.totalToolCalls)}</p></div>
              </div>
              {p.models.size > 0 && (
                <div className="mt-3 flex gap-1.5 flex-wrap">
                  {Array.from(p.models).map(m => (
                    <span key={m} className={`text-xs px-2 py-0.5 rounded-full font-medium ${m.includes('opus') ? 'bg-purple-900/50 text-purple-300' : m.includes('sonnet') ? 'bg-blue-900/50 text-blue-300' : 'bg-slate-800 text-slate-400'}`}>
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
