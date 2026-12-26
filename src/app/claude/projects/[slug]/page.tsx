'use client'

import { useMemo, use, useCallback } from 'react'
import Link from 'next/link'
import { useData } from '@/contexts/DataContext'
import { formatNumber, formatRelativeTime, projectDisplayName, shortModelName, modelBadgeClass } from '@/lib/utils'
import { searchSessionEntries } from '@/lib/browser/parse-claude'
import SessionsTable from '@/components/SessionsTable'
import ConversationSearch from '@/components/ConversationSearch'

interface Props {
  params: Promise<{ slug: string }>
}

export default function ClaudeProjectDetailPage({ params }: Props) {
  const { slug } = use(params)
  const decodedSlug = decodeURIComponent(slug)
  const { claudeView, loadClaudeSessionDetail } = useData()

  const searchSession = useCallback(async (id: string, query: string) => {
    const detail = await loadClaudeSessionDetail(id)
    return detail ? searchSessionEntries(detail.entries, query) : null
  }, [loadClaudeSessionDetail])

  const { sessions, projectPath, totalTokens, totalToolCalls, allModels, topTools } = useMemo(() => {
    const all = claudeView?.sessions ?? []
    const sessions = all.filter(s => s.projectSlug === decodedSlug)
    const projectPath = sessions[0]?.projectPath ?? ''
    const totalTokens = sessions.reduce((s, x) => s + x.inputTokens + x.outputTokens, 0)
    const totalToolCalls = sessions.reduce((s, x) => s + x.totalToolCalls, 0)
    // Dedup by display label (shortModelName collapses e.g. all Opus versions
    // to "Opus"), keeping one representative raw id per label for the badge.
    const modelByLabel = new Map<string, string>()
    for (const m of sessions.flatMap(s => s.models)) {
      const label = shortModelName(m)
      if (!modelByLabel.has(label)) modelByLabel.set(label, m)
    }
    const allModels = Array.from(modelByLabel.values())
    const toolMap = new Map<string, number>()
    for (const s of sessions) for (const [n, c] of Object.entries(s.toolCalls)) toolMap.set(n, (toolMap.get(n) || 0) + c)
    const topTools = Array.from(toolMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8)
    return { sessions, projectPath, totalTokens, totalToolCalls, allModels, topTools }
  }, [claudeView?.sessions, decodedSlug])

  if (sessions.length === 0) {
    return (
      <div className="p-8">
        <Link href="/claude/projects" className="inline-flex items-center gap-1.5 text-sm text-ink-dim hover:text-ink mb-6 transition-colors">
          <svg className="w-4 h-4 text-ink-faint" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 19l-7-7 7-7" /></svg>
          Projects
        </Link>
        <p className="text-sm text-ink-dim">Project not found.</p>
      </div>
    )
  }

  return (
    <div className="p-8">
      <Link href="/claude/projects" className="inline-flex items-center gap-1.5 text-sm text-ink-dim hover:text-ink mb-6 transition-colors">
        <svg className="w-4 h-4 text-ink-faint" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 19l-7-7 7-7" /></svg>
        Projects
      </Link>

      <div className="mb-6">
        <h1 className="font-display text-3xl text-ink">{projectDisplayName(projectPath)}</h1>
        <p className="text-xs text-ink-faint font-mono mt-1">{projectPath}</p>
        <div className="flex gap-1.5 mt-3">
          {allModels.map(m => (
            <span key={m} className={`font-mono text-[11px] px-1.5 py-0.5 rounded-sm border ${modelBadgeClass(m)}`}>
              {shortModelName(m)}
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
          <div key={stat.label} className="card p-5">
            <p className="microlabel">{stat.label}</p>
            <p className="mt-3 font-mono text-2xl text-ink tabular-nums leading-none">{stat.value}</p>
          </div>
        ))}
      </div>

      {topTools.length > 0 && (
        <div className="mb-6 card">
          <div className="px-5 py-3.5 border-b border-line">
            <h2 className="microlabel">Tools used</h2>
          </div>
          <div className="p-5 flex flex-wrap gap-2">
            {topTools.map(([name, count]) => (
              <div key={name} className="flex items-center gap-2 font-mono text-[11px] px-1.5 py-0.5 rounded-sm border bg-overlay text-ink-dim border-line">
                <span>{name}</span>
                <span className="text-ink-faint tabular-nums">{count}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mb-6">
        <div className="mb-3">
          <h2 className="microlabel">Search conversations</h2>
          <p className="text-xs text-ink-faint mt-1">Find which sessions discussed a topic — searches your messages and the agent&apos;s replies across this project.</p>
        </div>
        <ConversationSearch
          sessions={sessions.flatMap(s => [s, ...(s.subagents ?? [])]).map(s => ({
            id: s.id,
            title: s.isSubagent ? `Subagent · ${s.firstUserMessage}` : s.firstUserMessage,
            timeLabel: formatRelativeTime(s.startTime),
          }))}
          search={searchSession}
          basePath="/claude"
          agent="claude"
        />
      </div>

      <div className="card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-line">
          <h2 className="microlabel">Sessions</h2>
        </div>
        <SessionsTable sessions={sessions} showProject={false} basePath="/claude" keyboardNav />
      </div>
    </div>
  )
}
