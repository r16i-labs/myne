'use client'

import { useState, useEffect } from 'react'
import type { CodexAnalyticsData } from '@/lib/types'
import { formatNumber } from '@/lib/utils'
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Cell,
} from 'recharts'
import HourlyActivityChart from '@/components/charts/HourlyActivityChart'

function TokensChart({ data }: { data: Array<{ date: string; sessions: number; tokens: number }> }) {
  return (
    <ResponsiveContainer width="100%" height={200}>
      <AreaChart data={data} margin={{ top: 4, right: 24, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id="tokenGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
            <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
        <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false}
          tickFormatter={v => { const d = new Date(v + 'T00:00:00'); return `${d.getMonth()+1}/${d.getDate()}` }}
          interval={Math.floor(data.length / 8)} />
        <YAxis tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} width={40}
          tickFormatter={v => formatNumber(v)} />
        <Tooltip
          content={({ active, payload, label }) => {
            if (!active || !payload?.length) return null
            return (
              <div className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs shadow-lg">
                <p className="text-slate-400 mb-1">{label}</p>
                <p className="text-slate-200">{formatNumber(payload[0].value as number)} tokens</p>
              </div>
            )
          }}
        />
        <Area dataKey="tokens" stroke="#10b981" fill="url(#tokenGrad)" strokeWidth={1.5} dot={false} />
      </AreaChart>
    </ResponsiveContainer>
  )
}

function ModelChart({ data }: { data: Array<{ model: string; count: number }> }) {
  return (
    <ResponsiveContainer width="100%" height={160}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
        <XAxis type="number" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
        <YAxis type="category" dataKey="model" tick={{ fontSize: 11, fill: '#94a3b8' }}
          axisLine={false} tickLine={false} width={80} interval={0} />
        <Tooltip
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null
            return (
              <div className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs shadow-lg">
                <p className="text-slate-200">{payload[0].value} sessions</p>
              </div>
            )
          }}
        />
        <Bar dataKey="count" fill="#10b981" fillOpacity={0.8} radius={[0,3,3,0]} maxBarSize={18} />
      </BarChart>
    </ResponsiveContainer>
  )
}

export default function CodexAnalyticsPage() {
  const [data, setData] = useState<CodexAnalyticsData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/codex/analytics')
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json()
      })
      .then(json => { if ('dailyStats' in json) setData(json) })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-64">
        <div className="text-center">
          <div className="inline-block w-6 h-6 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-slate-500 mt-3">Loading analytics...</p>
        </div>
      </div>
    )
  }

  if (!data || !('dailyStats' in data)) return null

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-xl font-semibold text-slate-100">Analytics</h1>
        <p className="text-sm text-slate-500 mt-0.5">Usage trends and breakdowns — last 60 days</p>
      </div>

      {/* Token usage over time */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 mb-6">
        <h2 className="text-sm font-medium text-slate-300 mb-1">Token usage over time</h2>
        <p className="text-xs text-slate-600 mb-4">Total tokens per day</p>
        <TokensChart data={data.dailyStats} />
      </div>

      {/* Tools + Model + Hourly */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h2 className="text-sm font-medium text-slate-300 mb-4">Tool usage</h2>
          {data.toolStats && data.toolStats.length > 0 ? (
            <ResponsiveContainer width="100%" height={data.toolStats.slice(0, 10).length * 28 + 8}>
              <BarChart
                layout="vertical"
                data={data.toolStats.slice(0, 10).map(t => ({ name: t.name, count: t.totalCalls, isMcp: t.isMcp }))}
                margin={{ top: 0, right: 24, bottom: 0, left: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false}
                  tickFormatter={(v: number) => formatNumber(v)} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: '#94a3b8' }}
                  axisLine={false} tickLine={false} width={104} interval={0} />
                <Tooltip cursor={{ fill: 'rgba(148,163,184,0.05)' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null
                    const d = payload[0].payload as { name: string; count: number; isMcp: boolean }
                    return (
                      <div className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs shadow-lg">
                        <p className="text-slate-200 font-semibold font-mono">{d.name}</p>
                        <p className="text-slate-400">{d.count.toLocaleString()} calls</p>
                        <p style={{ color: d.isMcp ? '#8b5cf6' : '#10b981' }} className="mt-0.5">
                          {d.isMcp ? 'MCP' : 'native'}
                        </p>
                      </div>
                    )
                  }}
                />
                <Bar dataKey="count" radius={[0, 3, 3, 0]} maxBarSize={16}>
                  {data.toolStats.slice(0, 10).map((t, i) => (
                    <Cell key={i} fill={t.isMcp ? '#8b5cf6' : '#10b981'} fillOpacity={0.8} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-xs text-slate-600 italic">No tool data yet</p>
          )}
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h2 className="text-sm font-medium text-slate-300 mb-4">Model breakdown</h2>
          <ModelChart data={data.modelBreakdown} />
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h2 className="text-sm font-medium text-slate-300 mb-1">Activity by hour</h2>
          <p className="text-xs text-slate-600 mb-4">6 am → 6 am</p>
          <HourlyActivityChart data={data.hourlyActivity} accentColor="#10b981" />
        </div>
      </div>

      {/* Projects breakdown */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800">
          <h2 className="text-sm font-medium text-slate-300">Projects breakdown</h2>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-800">
              {['Project', 'Sessions', 'Total tokens', 'Last active'].map(h => (
                <th key={h} className="text-left py-3 px-4 text-xs font-medium text-slate-500 uppercase tracking-wider">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/50">
            {data.topProjects.map(p => (
              <tr key={p.cwd} className="hover:bg-slate-800/30 transition-colors">
                <td className="py-3 px-4">
                  <p className="text-slate-300 text-xs font-medium">{p.projectName}</p>
                  <p className="text-xs text-slate-600 font-mono mt-0.5">
                    {p.cwd.replace(/^\/Users\/[^/]+/, '~')}
                  </p>
                </td>
                <td className="py-3 px-4 text-slate-400 tabular-nums">{p.sessions}</td>
                <td className="py-3 px-4 text-slate-400 tabular-nums">{formatNumber(p.totalTokens)}</td>
                <td className="py-3 px-4 text-slate-500 text-xs">
                  {new Date(p.lastActive * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Tools breakdown */}
      {data.toolStats && data.toolStats.length > 0 && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden mt-6">
          <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-medium text-slate-300">Tools used</h2>
            <div className="flex items-center gap-3 text-xs text-slate-500">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />native
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-violet-500" />MCP
              </span>
            </div>
          </div>
          <div className="divide-y divide-slate-800/50">
            {data.toolStats.map((tool) => {
              const maxCalls = data.toolStats[0]?.totalCalls || 1
              const pct = (tool.totalCalls / maxCalls) * 100
              const color = tool.isMcp ? '#8b5cf6' : '#10b981'
              return (
                <div key={tool.name} className="flex items-center gap-4 px-5 py-2.5">
                  <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: color }} />
                  <span className="text-xs font-mono text-slate-300 w-44 flex-shrink-0">{tool.name}</span>
                  <div className="flex-1 bg-slate-800 rounded-full h-1.5">
                    <div className="h-1.5 rounded-full" style={{ width: `${pct}%`, backgroundColor: color, opacity: 0.7 }} />
                  </div>
                  <span className="text-xs tabular-nums text-slate-400 w-12 text-right">{formatNumber(tool.totalCalls)}</span>
                  <span className="text-xs text-slate-600 w-20 text-right">{tool.sessionCount} sessions</span>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
