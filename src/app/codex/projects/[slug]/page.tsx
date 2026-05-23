'use client'

import { useMemo, use } from 'react'
import Link from 'next/link'
import { useData } from '@/contexts/DataContext'
import { formatNumber } from '@/lib/utils'
import { formatDistanceToNow } from 'date-fns'

interface Props {
  params: Promise<{ slug: string }>
}

function relativeTime(unixSec: number): string {
  try { return formatDistanceToNow(new Date(unixSec * 1000), { addSuffix: true }) } catch { return '—' }
}

function formatDurationMs(ms: number): string {
  if (ms < 60_000) return `${Math.round(ms / 1000)}s`
  const mins = Math.floor(ms / 60_000)
  if (mins < 60) return `${mins}m`
  return `${Math.floor(mins / 60)}h ${mins % 60}m`
}

export default function CodexProjectDetailPage({ params }: Props) {
  const { slug } = use(params)
  const cwd = decodeURIComponent(slug)
  const { codex } = useData()

  const { sessions, projectName, projectPath, totalTokens, allModels, lastActive } = useMemo(() => {
    const all = codex.data?.sessions ?? []
    const sessions = all.filter(s => s.cwd === cwd).sort((a, b) => b.createdAt - a.createdAt)
    const projectName = sessions[0]?.projectName ?? cwd.split('/').at(-1) ?? cwd
    const projectPath = cwd.replace(/^\/Users\/[^/]+\//, '~/')
    const totalTokens = sessions.reduce((s, x) => s + x.tokensUsed, 0)
    const allModels = [...new Set(sessions.map(s => s.model).filter(Boolean))]
    const lastActive = sessions[0]?.createdAt ?? 0
    return { sessions, projectName, projectPath, totalTokens, allModels, lastActive }
  }, [codex.data?.sessions, cwd])

  if (sessions.length === 0) {
    return (
      <div className="p-8">
        <Link href="/codex/projects" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-300 mb-6 transition-colors">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          Projects
        </Link>
        <p className="text-slate-500">Project not found.</p>
      </div>
    )
  }

  return (
    <div className="p-8">
      <Link
        href="/codex/projects"
        className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-300 mb-6 transition-colors"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
        Projects
      </Link>

      <div className="mb-6">
        <h1 className="text-xl font-semibold text-slate-100">{projectName}</h1>
        <p className="text-xs text-slate-600 font-mono mt-1">{projectPath}</p>
        <div className="flex gap-1.5 mt-3">
          {allModels.map(m => (
            <span key={m} className="text-xs px-2.5 py-1 rounded-full font-medium bg-green-900/50 text-green-300">
              {m}
            </span>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Sessions', value: sessions.length },
          { label: 'Total tokens', value: formatNumber(totalTokens) },
          { label: 'Avg tokens', value: formatNumber(Math.round(totalTokens / sessions.length)) },
          { label: 'Last active', value: relativeTime(lastActive) },
        ].map(stat => (
          <div key={stat.label} className="bg-slate-900 border border-slate-800 rounded-xl px-5 py-4">
            <p className="text-xs text-slate-600 uppercase tracking-wider mb-2">{stat.label}</p>
            <p className="text-2xl font-bold text-slate-100 tabular-nums">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800">
          <h2 className="text-sm font-medium text-slate-300">Sessions</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-800">
                {['First message', 'When', 'Model', 'Tokens', 'Duration'].map(h => (
                  <th key={h} className="text-left py-3 px-4 text-xs font-medium text-slate-500 uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50">
              {sessions.map(session => (
                <tr key={session.id} className="hover:bg-slate-800/40 transition-colors cursor-pointer">
                  <td className="py-3 px-4 max-w-xs">
                    <Link href={`/codex/sessions/${session.id}`} className="block">
                      <p className="text-slate-300 line-clamp-1">
                        {session.firstUserMessage || <span className="text-slate-600 italic">empty session</span>}
                      </p>
                    </Link>
                  </td>
                  <td className="py-3 px-4 text-slate-500 whitespace-nowrap text-xs">{relativeTime(session.createdAt)}</td>
                  <td className="py-3 px-4">
                    <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-green-900/40 text-green-300">{session.model}</span>
                  </td>
                  <td className="py-3 px-4 text-slate-400 tabular-nums text-right">{formatNumber(session.tokensUsed)}</td>
                  <td className="py-3 px-4 text-slate-500 text-xs whitespace-nowrap text-right">{formatDurationMs(session.durationMs)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
