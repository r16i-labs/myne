import { getCodexOverviewData } from '@/lib/parse-codex'
import { formatNumber } from '@/lib/utils'
import { formatDistanceToNow } from 'date-fns'
import Link from 'next/link'

export const dynamic = 'force-dynamic'

function relativeTime(unixSec: number): string {
  try {
    return formatDistanceToNow(new Date(unixSec * 1000), { addSuffix: true })
  } catch {
    return '—'
  }
}

export default function CodexProjectsPage() {
  const data = getCodexOverviewData()

  const projects = [...data.topProjects].sort((a, b) => b.lastActive - a.lastActive)

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-xl font-semibold text-slate-100">Projects</h1>
        <p className="text-sm text-slate-500 mt-0.5">{data.totalProjects} projects</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {projects.map(p => (
          <Link
            key={p.cwd}
            href={`/codex/projects/${encodeURIComponent(p.cwd)}`}
            className="block bg-slate-900 border border-slate-800 rounded-xl p-5 hover:border-slate-700 transition-all"
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="min-w-0">
                <p className="font-medium text-slate-200">{p.projectName}</p>
                <p className="text-xs text-slate-600 font-mono mt-0.5 truncate" title={p.cwd}>
                  {p.cwd.replace(/^\/Users\/[^/]+/, '~')}
                </p>
              </div>
              <span className="text-xs text-slate-500 flex-shrink-0">
                {relativeTime(p.lastActive)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-xs text-slate-600 mb-1">Sessions</p>
                <p className="text-lg font-bold text-slate-200 tabular-nums">{p.sessions}</p>
              </div>
              <div>
                <p className="text-xs text-slate-600 mb-1">Tokens</p>
                <p className="text-lg font-bold text-slate-200 tabular-nums">
                  {formatNumber(p.totalTokens)}
                </p>
              </div>
            </div>

            {p.models.length > 0 && (
              <div className="mt-3 flex gap-1.5 flex-wrap">
                {p.models.map(m => (
                  <span
                    key={m}
                    className="text-xs px-2 py-0.5 rounded-full font-medium bg-green-900/40 text-green-300"
                  >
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
