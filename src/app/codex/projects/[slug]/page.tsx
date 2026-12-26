'use client'

import { useMemo, use, useCallback } from 'react'
import Link from 'next/link'
import { useData } from '@/contexts/DataContext'
import { formatNumber } from '@/lib/utils'
import { searchCodexEntries } from '@/lib/browser/parse-codex'
import ConversationSearch from '@/components/ConversationSearch'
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
  const { codex, loadCodexSessionDetail } = useData()

  const searchSession = useCallback(async (id: string, query: string) => {
    const detail = await loadCodexSessionDetail(id)
    return detail ? searchCodexEntries(detail.entries, query) : null
  }, [loadCodexSessionDetail])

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
        <Link href="/codex/projects" className="inline-flex items-center gap-1.5 text-sm text-ink-dim hover:text-ink mb-6 transition-colors">
          <svg className="w-4 h-4 text-ink-faint" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
          Projects
        </Link>
        <p className="text-sm text-ink-dim">Project not found.</p>
      </div>
    )
  }

  return (
    <div className="p-8">
      <Link
        href="/codex/projects"
        className="inline-flex items-center gap-1.5 text-sm text-ink-dim hover:text-ink mb-6 transition-colors"
      >
        <svg className="w-4 h-4 text-ink-faint" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
        </svg>
        Projects
      </Link>

      <div className="mb-6">
        <h1 className="font-display text-3xl text-ink">{projectName}</h1>
        <p className="text-xs text-ink-faint font-mono mt-1">{projectPath}</p>
        <div className="flex gap-1.5 mt-3">
          {allModels.map(m => (
            <span key={m} className="font-mono text-[11px] px-1.5 py-0.5 rounded-sm border bg-codex/10 text-codex border-codex/25">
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
          <div key={stat.label} className="card p-5">
            <p className="microlabel">{stat.label}</p>
            <p className="mt-3 font-mono text-2xl text-ink tabular-nums leading-none">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="mb-6">
        <div className="mb-3">
          <h2 className="microlabel">Search conversations</h2>
          <p className="text-xs text-ink-faint mt-1">Find which sessions discussed a topic — searches your messages and the agent&apos;s replies across this project.</p>
        </div>
        <ConversationSearch
          sessions={sessions.map(s => ({ id: s.id, title: s.firstUserMessage, timeLabel: relativeTime(s.createdAt) }))}
          search={searchSession}
          basePath="/codex"
          agent="codex"
        />
      </div>

      <div className="card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-line">
          <h2 className="microlabel">Sessions</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line bg-raised">
                {['First message', 'When', 'Model', 'Tokens', 'Agent time'].map(h => (
                  <th key={h} className="text-left py-3 px-4 microlabel font-normal">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {sessions.map(session => (
                <tr key={session.id} className="hover:bg-overlay/60 transition-colors cursor-pointer">
                  <td className="py-3 px-4 max-w-xs">
                    <Link href={`/codex/sessions/${session.id}`} className="block">
                      <p className="text-ink-dim line-clamp-1">
                        {session.firstUserMessage || <span className="text-ink-faint italic">empty session</span>}
                      </p>
                    </Link>
                  </td>
                  <td className="py-3 px-4 text-ink-faint font-mono tabular-nums whitespace-nowrap text-xs">{relativeTime(session.createdAt)}</td>
                  <td className="py-3 px-4">
                    <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-sm border bg-codex/10 text-codex border-codex/25">{session.model}</span>
                  </td>
                  <td className="py-3 px-4 text-ink-dim font-mono tabular-nums text-right">{formatNumber(session.tokensUsed)}</td>
                  <td className="py-3 px-4 text-ink-faint font-mono tabular-nums text-xs whitespace-nowrap text-right">{formatDurationMs(session.activeMs)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
