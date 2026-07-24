'use client'

import { useData } from '@/contexts/DataContext'
import { formatNumber } from '@/lib/utils'
import { chart } from '@/lib/theme'
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Cell,
} from 'recharts'
import HourlyActivityChart from '@/components/charts/HourlyActivityChart'

const NATIVE_COLOR = chart.codex
const MCP_COLOR    = chart.series[4]

function TokensChart({ data }: { data: Array<{ date: string; sessions: number; tokens: number }> }) {
  return (
    <ResponsiveContainer width="100%" height={200}>
      <AreaChart data={data} margin={{ top: 4, right: 24, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id="tokenGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={chart.codex} stopOpacity={0.3} />
            <stop offset="95%" stopColor={chart.codex} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke={chart.grid} vertical={false} />
        <XAxis dataKey="date" tick={{ fontSize: 10, fill: chart.axis }} axisLine={false} tickLine={false}
          tickFormatter={v => { const d = new Date(v + 'T00:00:00'); return `${d.getMonth()+1}/${d.getDate()}` }}
          interval={Math.floor(data.length / 8)} />
        <YAxis tick={{ fontSize: 10, fill: chart.axis }} axisLine={false} tickLine={false} width={40}
          tickFormatter={v => formatNumber(v)} />
        <Tooltip
          content={({ active, payload, label }) => {
            if (!active || !payload?.length) return null
            return (
              <div className="bg-overlay border border-line-strong rounded px-3 py-2 text-xs font-mono">
                <p className="text-ink-faint mb-1">{label}</p>
                <p className="text-ink tabular-nums">{formatNumber(payload[0].value as number)} tokens</p>
              </div>
            )
          }}
        />
        <Area dataKey="tokens" stroke={chart.codex} fill="url(#tokenGrad)" strokeWidth={1.5} dot={false} />
      </AreaChart>
    </ResponsiveContainer>
  )
}

function ModelChart({ data }: { data: Array<{ model: string; count: number }> }) {
  return (
    <ResponsiveContainer width="100%" height={160}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={chart.grid} horizontal={false} />
        <XAxis type="number" tick={{ fontSize: 10, fill: chart.axis }} axisLine={false} tickLine={false} />
        <YAxis type="category" dataKey="model" tick={{ fontSize: 11, fill: chart.axis }}
          axisLine={false} tickLine={false} width={80} interval={0} />
        <Tooltip
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null
            return (
              <div className="bg-overlay border border-line-strong rounded px-3 py-2 text-xs font-mono">
                <p className="text-ink tabular-nums">{payload[0].value} sessions</p>
              </div>
            )
          }}
        />
        <Bar dataKey="count" fill={chart.codex} fillOpacity={0.8} maxBarSize={18} />
      </BarChart>
    </ResponsiveContainer>
  )
}

export default function CodexAnalyticsPage() {
  const { codex } = useData()
  const data = codex.data?.analytics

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
          <p className="text-xs text-ink-faint mt-1">Total tokens per day</p>
        </div>
        <div className="p-5">
          <TokensChart data={data.dailyStats} />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="card">
          <div className="px-5 py-3.5 border-b border-line">
            <h2 className="microlabel">Tool usage</h2>
          </div>
          <div className="p-5">
            {data.toolStats && data.toolStats.length > 0 ? (
              <ResponsiveContainer width="100%" height={data.toolStats.slice(0, 10).length * 28 + 8}>
                <BarChart
                  layout="vertical"
                  data={data.toolStats.slice(0, 10).map(t => ({ name: t.name, count: t.totalCalls, isMcp: t.isMcp }))}
                  margin={{ top: 0, right: 24, bottom: 0, left: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={chart.grid} horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 10, fill: chart.axis }} axisLine={false} tickLine={false}
                    tickFormatter={(v: number) => formatNumber(v)} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: chart.axis }}
                    axisLine={false} tickLine={false} width={104} interval={0} />
                  <Tooltip cursor={{ fill: 'rgb(38 34 28 / 0.4)' }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null
                      const d = payload[0].payload as { name: string; count: number; isMcp: boolean }
                      return (
                        <div className="bg-overlay border border-line-strong rounded px-3 py-2 text-xs font-mono">
                          <p className="text-ink">{d.name}</p>
                          <p className="text-ink-dim tabular-nums">{d.count.toLocaleString()} calls</p>
                          <p style={{ color: d.isMcp ? MCP_COLOR : NATIVE_COLOR }} className="mt-0.5">
                            {d.isMcp ? 'MCP' : 'native'}
                          </p>
                        </div>
                      )
                    }}
                  />
                  <Bar dataKey="count" maxBarSize={16}>
                    {data.toolStats.slice(0, 10).map((t, i) => (
                      <Cell key={i} fill={t.isMcp ? MCP_COLOR : NATIVE_COLOR} fillOpacity={0.8} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-xs text-ink-faint italic">No tool data yet</p>
            )}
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
            <HourlyActivityChart data={data.hourlyActivity} accentColor={chart.codex} />
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-line">
          <h2 className="microlabel">Projects breakdown</h2>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line bg-raised">
              {['Project', 'Sessions', 'Total tokens', 'Last active'].map(h => (
                <th key={h} className="text-left py-3 px-4 microlabel font-normal">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {data.topProjects.map(p => (
              <tr key={p.cwd} className="hover:bg-overlay/60 transition-colors">
                <td className="py-3 px-4">
                  <p className="text-ink-dim text-xs font-medium">{p.projectName}</p>
                  <p className="text-xs text-ink-faint font-mono mt-0.5">
                    {p.cwd.replace(/^\/Users\/[^/]+/, '~')}
                  </p>
                </td>
                <td className="py-3 px-4 text-ink-dim font-mono tabular-nums">{p.sessions}</td>
                <td className="py-3 px-4 text-ink-dim font-mono tabular-nums">{formatNumber(p.totalTokens)}</td>
                <td className="py-3 px-4 text-ink-faint font-mono tabular-nums text-xs">
                  {new Date(p.lastActive * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {data.toolStats && data.toolStats.length > 0 && (
        <div className="card overflow-hidden mt-6">
          <div className="px-5 py-3.5 border-b border-line flex items-center justify-between">
            <h2 className="microlabel">Tools used</h2>
            <div className="flex items-center gap-3 text-xs text-ink-faint font-mono">
              <span className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: NATIVE_COLOR }} />native
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: MCP_COLOR }} />MCP
              </span>
            </div>
          </div>
          <div className="divide-y divide-line">
            {data.toolStats.map((tool) => {
              const maxCalls = data.toolStats[0]?.totalCalls || 1
              const pct = (tool.totalCalls / maxCalls) * 100
              const color = tool.isMcp ? MCP_COLOR : NATIVE_COLOR
              return (
                <div key={tool.name} className="flex items-center gap-4 px-5 py-2.5">
                  <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: color }} />
                  <span className="text-xs font-mono text-ink-dim w-44 flex-shrink-0">{tool.name}</span>
                  <div className="flex-1 bg-overlay h-1.5">
                    <div className="h-1.5" style={{ width: `${pct}%`, backgroundColor: color, opacity: 0.7 }} />
                  </div>
                  <span className="text-xs font-mono tabular-nums text-ink-dim w-12 text-right">{formatNumber(tool.totalCalls)}</span>
                  <span className="text-xs text-ink-faint font-mono tabular-nums w-20 text-right">{tool.sessionCount} sessions</span>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
