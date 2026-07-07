'use client'

import { useMemo, use } from 'react'
import Link from 'next/link'
import { useData } from '@/contexts/DataContext'
import { formatNumber, formatRelativeTime, projectDisplayName } from '@/lib/utils'
import SessionsTable from '@/components/SessionsTable'

interface Props {
  params: Promise<{ slug: string }>
}

export default function ClaudeProjectDetailPage({ params }: Props) {
  const { slug } = use(params)
  const decodedSlug = decodeURIComponent(slug)
  const { claudeView } = useData()

  const { sessions, projectPath, totalTokens, totalToolCalls, allModels, topTools } = useMemo(() => {
    const all = claudeView?.sessions ?? []
    const sessions = all.filter(s => s.projectSlug === decodedSlug)
    const projectPath = sessions[0]?.projectPath ?? ''
    const totalTokens = sessions.reduce((s, x) => s + x.inputTokens + x.outputTokens, 0)
    const totalToolCalls = sessions.reduce((s, x) => s + x.totalToolCalls, 0)
    const allModels = new Set(sessions.flatMap(s => s.models))
    const toolMap = new Map<string, number>()
    for (const s of sessions) for (const [n, c] of Object.entries(s.toolCalls)) toolMap.set(n, (toolMap.get(n) || 0) + c)
    const topTools = Array.from(toolMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8)
    return { sessions, projectPath, totalTokens, totalToolCalls, allModels, topTools }
  }, [claudeView?.sessions, decodedSlug])

  if (sessions.length === 0) {
    return (
      <div className="p-8">
        <Link href="/claude/projects" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-300 mb-6 transition-colors">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          Projects
        </Link>
        <p className="text-slate-500">Project not found.</p>
      </div>
    )
  }

  return (
    <div className="p-8">
      <Link href="/claude/projects" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-300 mb-6 transition-colors">
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
        Projects
      </Link>

      <div className="mb-6">
        <h1 className="text-xl font-semibold text-slate-100">{projectDisplayName(projectPath)}</h1>
        <p className="text-xs text-slate-600 font-mono mt-1">{projectPath}</p>
        <div className="flex gap-1.5 mt-3">
          {Array.from(allModels).map(m => (
            <span key={m} className={`text-xs px-2.5 py-1 rounded-full font-medium ${m.includes('opus') ? 'bg-purple-900/50 text-purple-300' : m.includes('sonnet') ? 'bg-blue-900/50 text-blue-300' : 'bg-slate-800 text-slate-400'}`}>
              {m.includes('opus') ? 'Opus' : m.includes('sonnet') ? 'Sonnet' : m.includes('haiku') ? 'Haiku' : m}
            </span>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Sessions', value: sessions.length },
          { label: 'Total tokens', value: formatNumber(totalTokens) },
          { label: 'Tool calls', value: formatNumber(totalToolCalls) },
          { label: 'Last active', value: formatRelativeTime(sessions[0].startTime) },
        ].map(stat => (
          <div key={stat.label} className="bg-slate-900 border border-slate-800 rounded-xl px-5 py-4">
            <p className="text-xs text-slate-600 uppercase tracking-wider mb-2">{stat.label}</p>
            <p className="text-2xl font-bold text-slate-100 tabular-nums">{stat.value}</p>
          </div>
        ))}
      </div>

      {topTools.length > 0 && (
        <div className="mb-6 bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h2 className="text-sm font-medium text-slate-400 mb-3">Tools used</h2>
          <div className="flex flex-wrap gap-2">
            {topTools.map(([name, count]) => (
              <div key={name} className="flex items-center gap-2 px-3 py-1.5 bg-slate-800 rounded-lg">
                <span className="text-xs font-mono text-amber-300">{name}</span>
                <span className="text-xs text-slate-500 tabular-nums">{count}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800">
          <h2 className="text-sm font-medium text-slate-300">Sessions</h2>
        </div>
        <SessionsTable sessions={sessions} showProject={false} basePath="/claude" />
      </div>
    </div>
  )
}
