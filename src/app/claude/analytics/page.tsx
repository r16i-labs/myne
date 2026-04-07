'use client'

import { useState, useEffect } from 'react'
import type { AnalyticsData } from '@/lib/types'
import TokensChart from '@/components/charts/TokensChart'
import ToolsChart from '@/components/charts/ToolsChart'
import ModelChart from '@/components/charts/ModelChart'
import HourlyActivityChart from '@/components/charts/HourlyActivityChart'
import { formatNumber, projectDisplayName } from '@/lib/utils'
import Link from 'next/link'

export default function ClaudeAnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/claude/analytics')
      .then(r => r.json())
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-64">
        <div className="text-center">
          <div className="inline-block w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-slate-500 mt-3">Loading analytics...</p>
        </div>
      </div>
    )
  }

  if (!data) return null

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-xl font-semibold text-slate-100">Analytics</h1>
        <p className="text-sm text-slate-500 mt-0.5">Usage trends and breakdowns — last 60 days</p>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 mb-6">
        <h2 className="text-sm font-medium text-slate-300 mb-1">Token usage over time</h2>
        <p className="text-xs text-slate-600 mb-4">Input and output tokens per day</p>
        <TokensChart data={data.dailyStats} days={60} />
      </div>

      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h2 className="text-sm font-medium text-slate-300 mb-4">Tool usage</h2>
          <ToolsChart data={data.toolUsage} />
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h2 className="text-sm font-medium text-slate-300 mb-4">Model breakdown</h2>
          <ModelChart data={data.modelBreakdown} />
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h2 className="text-sm font-medium text-slate-300 mb-1">Activity by hour</h2>
          <p className="text-xs text-slate-600 mb-4">6 am → 6 am</p>
          <HourlyActivityChart data={data.hourlyActivity} accentColor="#3b82f6" />
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 mb-6">
        <h2 className="text-sm font-medium text-slate-300 mb-4">Entrypoints</h2>
        <div className="flex gap-4">
          {data.entrypointBreakdown.map(e => (
            <div key={e.name} className="bg-slate-800 rounded-lg px-5 py-3">
              <p className="text-xs text-slate-500 mb-1">{e.name || 'unknown'}</p>
              <p className="text-xl font-bold text-slate-200 tabular-nums">{e.count}</p>
              <p className="text-xs text-slate-600 mt-0.5">sessions</p>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <h2 className="text-sm font-medium text-slate-300">Projects breakdown</h2>
          <Link href="/claude/projects" className="text-xs text-blue-400 hover:text-blue-300">
            View projects →
          </Link>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-800">
              {['Project', 'Sessions', 'Input tokens', 'Output tokens', 'Tool calls', 'Last active'].map(h => (
                <th key={h} className="text-left py-3 px-4 text-xs font-medium text-slate-500 uppercase tracking-wider">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/50">
            {data.topProjects.map(p => (
              <tr key={p.slug} className="hover:bg-slate-800/30 transition-colors">
                <td className="py-3 px-4">
                  <Link href={`/claude/projects/${encodeURIComponent(p.slug)}`}
                    className="text-blue-400/80 hover:text-blue-300 text-xs font-mono transition-colors">
                    {projectDisplayName(p.displayPath)}
                  </Link>
                </td>
                <td className="py-3 px-4 text-slate-400 tabular-nums">{p.sessions}</td>
                <td className="py-3 px-4 text-slate-400 tabular-nums">{formatNumber(p.inputTokens)}</td>
                <td className="py-3 px-4 text-slate-400 tabular-nums">{formatNumber(p.outputTokens)}</td>
                <td className="py-3 px-4 text-slate-400 tabular-nums">{p.totalToolCalls}</td>
                <td className="py-3 px-4 text-slate-500 text-xs">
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
