import Link from 'next/link'
import { getAllSessions } from '@/lib/parse-claude'
import { formatNumber, formatRelativeTime, projectDisplayName } from '@/lib/utils'

export const dynamic = 'force-dynamic'

export default function ClaudeProjectsPage() {
  const sessions = getAllSessions(false)

  const projectMap = new Map<string, {
    slug: string
    displayPath: string
    sessions: number
    inputTokens: number
    outputTokens: number
    totalToolCalls: number
    lastActive: string
    models: Set<string>
  }>()

  for (const s of sessions) {
    const existing = projectMap.get(s.projectSlug)
    if (existing) {
      existing.sessions++
      existing.inputTokens += s.inputTokens
      existing.outputTokens += s.outputTokens
      existing.totalToolCalls += s.totalToolCalls
      if (s.startTime > existing.lastActive) existing.lastActive = s.startTime
      s.models.forEach(m => existing.models.add(m))
    } else {
      projectMap.set(s.projectSlug, {
        slug: s.projectSlug,
        displayPath: s.projectPath,
        sessions: 1,
        inputTokens: s.inputTokens,
        outputTokens: s.outputTokens,
        totalToolCalls: s.totalToolCalls,
        lastActive: s.startTime,
        models: new Set(s.models),
      })
    }
  }

  const projects = Array.from(projectMap.values()).sort(
    (a, b) => new Date(b.lastActive).getTime() - new Date(a.lastActive).getTime()
  )

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-xl font-semibold text-slate-100">Projects</h1>
        <p className="text-sm text-slate-500 mt-0.5">{projects.length} projects</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {projects.map(p => {
          const totalTokens = p.inputTokens + p.outputTokens
          const name = projectDisplayName(p.displayPath)

          return (
            <Link
              key={p.slug}
              href={`/claude/projects/${encodeURIComponent(p.slug)}`}
              className="bg-slate-900 border border-slate-800 rounded-xl p-5 hover:border-slate-600 hover:bg-slate-800/60 transition-all group"
            >
              <div className="flex items-start justify-between gap-3 mb-4">
                <div className="min-w-0">
                  <p className="font-medium text-slate-200 group-hover:text-white transition-colors">
                    {name}
                  </p>
                  <p className="text-xs text-slate-600 font-mono mt-0.5 truncate" title={p.displayPath}>
                    {p.displayPath}
                  </p>
                </div>
                <span className="text-xs text-slate-500 flex-shrink-0">
                  {formatRelativeTime(p.lastActive)}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <p className="text-xs text-slate-600 mb-1">Sessions</p>
                  <p className="text-lg font-bold text-slate-200 tabular-nums">{p.sessions}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-600 mb-1">Tokens</p>
                  <p className="text-lg font-bold text-slate-200 tabular-nums">{formatNumber(totalTokens)}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-600 mb-1">Tool calls</p>
                  <p className="text-lg font-bold text-slate-200 tabular-nums">{formatNumber(p.totalToolCalls)}</p>
                </div>
              </div>

              {p.models.size > 0 && (
                <div className="mt-3 flex gap-1.5 flex-wrap">
                  {Array.from(p.models).map(m => (
                    <span
                      key={m}
                      className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        m.includes('opus')
                          ? 'bg-purple-900/50 text-purple-300'
                          : m.includes('sonnet')
                          ? 'bg-blue-900/50 text-blue-300'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {m.includes('opus') ? 'Opus' : m.includes('sonnet') ? 'Sonnet' : m.includes('haiku') ? 'Haiku' : m}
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
