import { getCodexOverviewData } from '@/lib/parse-codex'
import { formatNumber } from '@/lib/utils'
import CodexActivityChart from '@/components/charts/CodexActivityChart'
import Link from 'next/link'
import { formatDistanceToNow } from 'date-fns'

export const dynamic = 'force-dynamic'

function relativeTime(unixSec: number): string {
  try {
    return formatDistanceToNow(new Date(unixSec * 1000), { addSuffix: true })
  } catch {
    return '—'
  }
}

function projectShortName(cwd: string): string {
  const normalized = cwd.replace(/^\/Users\/[^/]+\//, '~/')
  const parts = normalized.split('/')
  return parts[parts.length - 1] || normalized
}

export default function CodexDashboardPage() {
  const data = getCodexOverviewData()

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-xl font-semibold text-slate-100">Dashboard</h1>
        <p className="text-sm text-slate-500 mt-0.5">Lifetime usage across all Codex sessions</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4 mb-8">
        {[
          {
            label: 'Sessions',
            value: formatNumber(data.totalSessions),
            icon: (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
            ),
          },
          {
            label: 'Projects',
            value: data.totalProjects,
            icon: (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
              </svg>
            ),
          },
          {
            label: 'Total tokens',
            value: formatNumber(data.totalTokens),
            icon: (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            ),
          },
          {
            label: 'Avg tokens / session',
            value: formatNumber(data.avgTokensPerSession),
            icon: (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            ),
          },
        ].map(s => (
          <div key={s.label} className="bg-slate-900 border border-slate-800 rounded-xl px-5 py-4">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-green-500/70">{s.icon}</span>
              <p className="text-xs text-slate-500 uppercase tracking-wider">{s.label}</p>
            </div>
            <p className="text-2xl font-bold text-slate-100 tabular-nums">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Activity chart */}
      {data.dailyStats.length > 0 && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 mb-6">
          <h2 className="text-sm font-medium text-slate-300 mb-1">Activity — last 30 days</h2>
          <p className="text-xs text-slate-600 mb-4">Sessions (bars) · tokens (line)</p>
          <CodexActivityChart data={data.dailyStats} />
        </div>
      )}

      {/* Recent sessions + Top projects */}
      <div className="grid grid-cols-3 gap-4">
        <div className="col-span-2 bg-slate-900 border border-slate-800 rounded-xl">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
            <h2 className="text-sm font-medium text-slate-300">Recent sessions</h2>
            <Link href="/codex/sessions" className="text-xs text-green-400 hover:text-green-300">
              View all →
            </Link>
          </div>
          <div className="divide-y divide-slate-800/50">
            {data.recentSessions.slice(0, 8).map(session => (
              <Link key={session.id} href={`/codex/sessions/${session.id}`} className="flex items-start gap-4 px-5 py-3 hover:bg-slate-800/40 transition-colors cursor-pointer">
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-slate-300 line-clamp-1">
                    {session.firstUserMessage || (
                      <span className="text-slate-600 italic">empty session</span>
                    )}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {projectShortName(session.cwd)} · {relativeTime(session.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-green-900/40 text-green-300">
                    {session.model}
                  </span>
                  <span className="text-xs text-slate-600 tabular-nums">
                    {formatNumber(session.tokensUsed)} tok
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Top projects */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
            <h2 className="text-sm font-medium text-slate-300">Top projects</h2>
            <Link href="/codex/projects" className="text-xs text-green-400 hover:text-green-300">
              View all →
            </Link>
          </div>
          <div className="divide-y divide-slate-800/50">
            {data.topProjects.slice(0, 8).map(p => (
              <Link key={p.cwd} href={`/codex/projects/${encodeURIComponent(p.cwd)}`} className="flex items-center justify-between px-5 py-3 hover:bg-slate-800/40 transition-colors cursor-pointer">
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-slate-300 truncate">{p.projectName}</p>
                  <p className="text-xs text-slate-600 mt-0.5">{formatNumber(p.totalTokens)} tokens</p>
                </div>
                <span className="ml-3 text-xs text-slate-500 tabular-nums flex-shrink-0">
                  {p.sessions} session{p.sessions !== 1 ? 's' : ''}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
