'use client'

import { useData } from '@/contexts/DataContext'
import TokensChart from '@/components/charts/TokensChart'
import ToolsChart from '@/components/charts/ToolsChart'
import ModelChart from '@/components/charts/ModelChart'
import HourlyActivityChart from '@/components/charts/HourlyActivityChart'
import { formatNumber, projectDisplayName } from '@/lib/utils'
import { chart } from '@/lib/theme'
import Link from 'next/link'

export default function ClaudeAnalyticsPage() {
  const { claudeView } = useData()
  const data = claudeView?.analytics

  if (!data) return null

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="font-display text-3xl text-ink">Analytics</h1>
        <p className="text-sm text-ink-dim mt-1">Usage trends and breakdowns — last 60 days</p>
      </div>

      <div className="card mb-6">
        <div className="px-5 py-3.5 border-b border-line">
          <h2 className="microlabel">Token usage over time</h2>
          <p className="text-xs text-ink-faint mt-1">Input, output, and cache tokens per day (stacked)</p>
        </div>
        <div className="p-5">
          <TokensChart data={data.dailyStats} days={60} />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="card">
          <div className="px-5 py-3.5 border-b border-line">
            <h2 className="microlabel">Tool usage</h2>
          </div>
          <div className="p-5">
            <ToolsChart data={data.toolUsage} />
          </div>
        </div>
        <div className="card">
          <div className="px-5 py-3.5 border-b border-line">
            <h2 className="microlabel">Model breakdown</h2>
          </div>
          <div className="p-5">
            <ModelChart data={data.modelBreakdown} />
          </div>
        </div>
        <div className="card">
          <div className="px-5 py-3.5 border-b border-line">
            <h2 className="microlabel">Activity by hour</h2>
            <p className="text-xs text-ink-faint mt-1">6 am → 6 am</p>
          </div>
          <div className="p-5">
            <HourlyActivityChart data={data.hourlyActivity} accentColor={chart.claude} />
          </div>
        </div>
      </div>

      <div className="card mb-6">
        <div className="px-5 py-3.5 border-b border-line">
          <h2 className="microlabel">Entrypoints</h2>
        </div>
        <div className="p-5 flex gap-4">
          {data.entrypointBreakdown.map(e => (
            <div key={e.name} className="bg-overlay border border-line rounded-sm px-5 py-3">
              <p className="microlabel">{e.name || 'unknown'}</p>
              <p className="mt-2 font-mono text-xl text-ink tabular-nums">{e.count}</p>
              <p className="text-xs text-ink-faint mt-0.5">sessions</p>
            </div>
          ))}
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-line">
          <h2 className="microlabel">Projects breakdown</h2>
          <Link href="/claude/projects" className="text-xs font-mono text-claude hover:underline underline-offset-4">View projects →</Link>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-raised border-b border-line">
              {['Project', 'Sessions', 'Input tokens', 'Output tokens', 'Tool calls', 'Last active'].map(h => (
                <th key={h} className="text-left py-3 px-4 microlabel">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {data.topProjects.map(p => (
              <tr key={p.slug} className="hover:bg-overlay/60 transition-colors">
                <td className="py-3 px-4">
                  <Link href={`/claude/projects/${encodeURIComponent(p.slug)}`} className="text-claude hover:underline underline-offset-4 text-xs font-mono transition-colors">
                    {projectDisplayName(p.displayPath)}
                  </Link>
                </td>
                <td className="py-3 px-4 text-ink-dim font-mono tabular-nums">{p.sessions}</td>
                <td className="py-3 px-4 text-ink-dim font-mono tabular-nums">{formatNumber(p.inputTokens)}</td>
                <td className="py-3 px-4 text-ink-dim font-mono tabular-nums">{formatNumber(p.outputTokens)}</td>
                <td className="py-3 px-4 text-ink-dim font-mono tabular-nums">{p.totalToolCalls}</td>
                <td className="py-3 px-4 text-ink-faint font-mono tabular-nums text-xs">
                  {new Date(p.lastActive).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
