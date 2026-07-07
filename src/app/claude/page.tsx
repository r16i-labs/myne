'use client'

import { useState } from 'react'
import { useData } from '@/contexts/DataContext'
import { formatNumber, formatRelativeTime, projectDisplayName, shortModelName, formatDuration } from '@/lib/utils'
import StatCard from '@/components/StatCard'
import ActivityChart from '@/components/charts/ActivityChart'
import Link from 'next/link'
import type { SessionMeta } from '@/lib/types'

function entrypointLabel(e: string): string {
  if (e === 'vscode') return 'VS Code'
  if (e === 'jetbrains') return 'JetBrains'
  if (e === 'cli') return 'CLI'
  return e || 'CLI'
}

function runningFor(startedAt: number): string {
  // startedAt is Unix ms; guard against bad data
  const secs = Math.max(0, Math.floor((Date.now() - startedAt) / 1000))
  if (secs < 60) return `${secs}s`
  const mins = Math.floor(secs / 60)
  if (mins < 60) return `${mins}m`
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return m > 0 ? `${h}h ${m}m` : `${h}h`
}

export default function ClaudeDashboardPage() {
  const { claudeView } = useData()
  const data = claudeView?.overview
  const [tab, setTab] = useState<'recent' | 'active'>('recent')

  if (!data) return null

  const totalTokens = data.totalInputTokens + data.totalOutputTokens
  const activeSessions = data.activeSessions

  // Build a map from sessionId → SessionMeta for timing + linking
  const sessionMap = new Map<string, SessionMeta>()
  for (const s of claudeView?.sessions ?? []) {
    sessionMap.set(s.id, s)
  }

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-xl font-semibold text-slate-100">Dashboard</h1>
        <p className="text-sm text-slate-500 mt-0.5">Lifetime usage across all Claude Code sessions</p>
      </div>

      <div className="grid grid-cols-5 gap-4 mb-8">
        <StatCard label="Sessions" value={formatNumber(data.totalSessions)} icon={<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>} />
        <StatCard label="Projects" value={data.totalProjects} icon={<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" /></svg>} />
        <StatCard label="Total tokens" value={formatNumber(totalTokens)} sub={`${formatNumber(data.totalInputTokens)} in · ${formatNumber(data.totalOutputTokens)} out`} icon={<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>} />
        <StatCard label="Tool calls" value={formatNumber(data.totalToolCalls)} icon={<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /></svg>} />
        <StatCard label="Models used" value={data.modelBreakdown.length} sub={data.modelBreakdown.map(m => shortModelName(m.model)).join(' · ')} icon={<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17H4a2 2 0 01-2-2V5a2 2 0 012-2h16a2 2 0 012 2v10a2 2 0 01-2 2h-1" /></svg>} />
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 mb-6">
        <h2 className="text-sm font-medium text-slate-300 mb-1">Activity — last 30 days</h2>
        <p className="text-xs text-slate-600 mb-4">Sessions per day (bars) · tokens per day (line)</p>
        <ActivityChart data={data.dailyStats} />
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="col-span-2 bg-slate-900 border border-slate-800 rounded-xl">
          {/* Header with Recent / Active toggle */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
            <div className="flex items-center gap-0.5 bg-slate-800/70 rounded-lg p-0.5">
              <button
                onClick={() => setTab('recent')}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                  tab === 'recent'
                    ? 'bg-slate-700 text-slate-200 shadow-sm'
                    : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                Recent
              </button>
              <button
                onClick={() => setTab('active')}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 ${
                  tab === 'active'
                    ? 'bg-slate-700 text-slate-200 shadow-sm'
                    : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                Active
                {activeSessions.length > 0 && (
                  <>
                    <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
                    <span className="tabular-nums text-green-400">{activeSessions.length}</span>
                  </>
                )}
              </button>
            </div>
            <Link href="/claude/sessions" className="text-xs text-blue-400 hover:text-blue-300">View all →</Link>
          </div>

          {/* Recent tab */}
          {tab === 'recent' && (
            <div className="divide-y divide-slate-800/50">
              {data.recentSessions.slice(0, 8).map(session => (
                <Link key={session.filePath} href={`/claude/sessions/${session.id}`}
                  className="flex items-center gap-4 px-5 py-3 hover:bg-slate-800/40 transition-colors group">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-slate-300 group-hover:text-slate-100 line-clamp-1 transition-colors">
                      {session.firstUserMessage || <span className="text-slate-600 italic">empty session</span>}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {projectDisplayName(session.projectPath)} · {formatRelativeTime(session.startTime)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${session.primaryModel.includes('opus') ? 'bg-purple-900/50 text-purple-300' : 'bg-blue-900/50 text-blue-300'}`}>
                      {shortModelName(session.primaryModel)}
                    </span>
                    <span className="text-xs text-slate-600 tabular-nums w-16 text-right">{formatDuration(session.durationMs)}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}

          {/* Active tab */}
          {tab === 'active' && (
            <div className="divide-y divide-slate-800/50">
              {activeSessions.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-14 text-center">
                  <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center mb-3">
                    <span className="w-2 h-2 rounded-full bg-slate-700" />
                  </div>
                  <p className="text-sm text-slate-500">No active sessions</p>
                  <p className="text-xs text-slate-600 mt-1">Running Claude Code sessions will appear here</p>
                </div>
              ) : (
                activeSessions.map(s => {
                  const meta = sessionMap.get(s.sessionId)
                  const projectName = meta
                    ? projectDisplayName(meta.projectPath)
                    : projectDisplayName(s.cwd)
                  // Prefer JSONL startTime over process startedAt
                  const elapsed = meta
                    ? runningFor(new Date(meta.startTime).getTime())
                    : runningFor(s.startedAt)
                  return (
                    <div key={s.pid} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-800/40 transition-colors group">
                      <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-slate-300 group-hover:text-slate-100 truncate transition-colors">
                          {meta?.firstUserMessage || projectName}
                        </p>
                        <p className="text-xs text-slate-600 font-mono truncate mt-0.5" title={s.cwd}>
                          {s.cwd}
                        </p>
                      </div>
                      <div className="flex items-center gap-2.5 flex-shrink-0">
                        <span className="text-xs px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 font-medium">
                          {entrypointLabel(s.entrypoint)}
                        </span>
                        <span className="text-xs text-green-400 tabular-nums font-medium w-14 text-right">
                          {elapsed}
                        </span>
                        {meta ? (
                          <Link
                            href={`/claude/sessions/${meta.id}`}
                            className="text-xs text-blue-400 hover:text-blue-300 transition-colors"
                          >
                            View →
                          </Link>
                        ) : (
                          <span className="text-xs text-slate-700 w-10" />
                        )}
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          )}
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
            <h2 className="text-sm font-medium text-slate-300">Top projects</h2>
            <Link href="/claude/projects" className="text-xs text-blue-400 hover:text-blue-300">View all →</Link>
          </div>
          <div className="divide-y divide-slate-800/50">
            {data.topProjects.slice(0, 8).map(p => (
              <Link key={p.slug} href={`/claude/projects/${encodeURIComponent(p.slug)}`}
                className="flex items-center justify-between px-5 py-3 hover:bg-slate-800/40 transition-colors group">
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-slate-300 group-hover:text-slate-100 truncate transition-colors">{projectDisplayName(p.displayPath)}</p>
                  <p className="text-xs text-slate-600 mt-0.5">{formatNumber(p.inputTokens + p.outputTokens)} tokens</p>
                </div>
                <span className="ml-3 text-xs text-slate-500 tabular-nums flex-shrink-0">{p.sessions} session{p.sessions !== 1 ? 's' : ''}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
