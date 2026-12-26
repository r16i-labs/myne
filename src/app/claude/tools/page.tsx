'use client'

import { useState } from 'react'
import { useData } from '@/contexts/DataContext'
import type { ToolStats, McpServerStats } from '@/lib/types'
import { formatNumber } from '@/lib/utils'
import { chart } from '@/lib/theme'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts'

function Sparkline({ data }: { data: Array<{ date: string; count: number }> }) {
  const max = Math.max(...data.map(d => d.count), 1)
  const h = 24, w = 80
  const points = data.map((d, i) => {
    const x = (i / (data.length - 1)) * w
    const y = h - (d.count / max) * h
    return `${x},${y}`
  }).join(' ')
  return <svg width={w} height={h} className="opacity-70"><polyline points={points} fill="none" stroke={chart.claude} strokeWidth="1.5" /></svg>
}

// MCP accent — series slot distinct from the claude signature yellow
const MCP_COLOR = chart.series[4]

function NativeToolRow({ tool, maxCalls }: { tool: ToolStats; maxCalls: number }) {
  const pct = maxCalls > 0 ? (tool.totalCalls / maxCalls) * 100 : 0
  return (
    <tr className="hover:bg-overlay/60 transition-colors">
      <td className="py-3 px-4"><span className="text-sm font-mono text-ink">{tool.name}</span></td>
      <td className="py-3 px-4"><div className="flex items-center gap-2"><div className="flex-1 bg-overlay h-1 w-32"><div className="h-1 bg-claude/70" style={{ width: `${pct}%` }} /></div><span className="text-sm font-mono tabular-nums text-ink-dim w-12 text-right">{formatNumber(tool.totalCalls)}</span></div></td>
      <td className="py-3 px-4 text-sm font-mono text-ink-faint tabular-nums text-right">{tool.sessionCount}</td>
      <td className="py-3 px-4 text-sm font-mono text-ink-faint tabular-nums text-right">{tool.projectCount}</td>
      <td className="py-3 px-4"><Sparkline data={tool.callsByDay} /></td>
    </tr>
  )
}

function McpServerCard({ server, colorIdx }: { server: McpServerStats; colorIdx: number }) {
  const color = chart.series[colorIdx % chart.series.length]
  const maxCalls = server.tools[0]?.totalCalls || 1
  return (
    <div className="card overflow-hidden">
      <div className="px-5 py-3.5 border-b border-line flex items-center justify-between">
        <div className="min-w-0">
          <p className="text-sm font-medium text-ink">{server.displayName}</p>
          <p className="text-xs text-ink-faint font-mono">{server.server}</p>
        </div>
        <div className="text-right shrink-0">
          <p className="font-mono text-lg text-ink tabular-nums">{formatNumber(server.totalCalls)}</p>
          <p className="microlabel">total calls</p>
        </div>
      </div>
      <div className="divide-y divide-line">
        {server.tools.map(tool => {
          const pct = maxCalls > 0 ? (tool.totalCalls / maxCalls) * 100 : 0
          return (
            <div key={tool.name} className="flex items-center gap-3 px-5 py-2.5 hover:bg-overlay/60 transition-colors">
              <span className="text-xs font-mono text-ink-dim flex-1 truncate">{tool.displayName}</span>
              <div className="w-24 bg-overlay h-1"><div className="h-1 opacity-80" style={{ width: `${pct}%`, backgroundColor: color }} /></div>
              <span className="text-xs font-mono tabular-nums text-ink-faint w-8 text-right">{tool.totalCalls}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function TopToolsChart({ data }: { data: Array<{ name: string; count: number; isMcp: boolean }> }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data} margin={{ top: 4, right: 12, bottom: 40, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={chart.grid} vertical={false} />
        <XAxis dataKey="name" tick={{ fontSize: 10, fill: chart.axis }} axisLine={false} tickLine={false} angle={-35} textAnchor="end" interval={0} />
        <YAxis tick={{ fontSize: 11, fill: chart.axis }} axisLine={false} tickLine={false} width={36} tickFormatter={v => formatNumber(v)} />
        <Tooltip cursor={{ fill: 'rgba(234,228,216,0.04)' }} content={({ active, payload }) => {
          if (!active || !payload?.length) return null
          const d = payload[0].payload as { name: string; count: number; isMcp: boolean }
          return <div className="bg-overlay border border-line-strong rounded-sm px-3 py-2 text-xs"><p className="text-ink font-mono">{d.name}</p><p className="text-ink-dim font-mono tabular-nums">{d.count.toLocaleString()} calls</p><p className="text-ink-faint">{d.isMcp ? 'MCP tool' : 'Native tool'}</p></div>
        }} />
        <Bar dataKey="count" radius={[0, 0, 0, 0]} maxBarSize={32}>
          {data.map(entry => <Cell key={entry.name} fill={entry.isMcp ? MCP_COLOR : chart.claude} fillOpacity={0.85} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

export default function ClaudeToolsPage() {
  const { claudeView } = useData()
  const data = claudeView?.tools
  const [activeTab, setActiveTab] = useState<'native' | 'mcp'>('native')

  if (!data) return null

  const topTools = [
    ...data.nativeTools.map(t => ({ name: t.name, count: t.totalCalls, isMcp: false })),
    ...data.mcpServers.flatMap(s => s.tools.map(t => ({ name: t.displayName, count: t.totalCalls, isMcp: true }))),
  ].sort((a, b) => b.count - a.count).slice(0, 15)

  const nativeMax = data.nativeTools[0]?.totalCalls || 1

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="font-display text-3xl text-ink">Tools &amp; MCPs</h1>
        <p className="text-sm text-ink-dim mt-1">Usage across all sessions</p>
      </div>

      <div className="grid grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Total calls', value: formatNumber(data.totalCalls), sub: `${formatNumber(data.totalNativeCalls)} native · ${formatNumber(data.totalMcpCalls)} MCP` },
          { label: 'Native tools', value: data.uniqueNativeTools, sub: `${formatNumber(data.totalNativeCalls)} calls` },
          { label: 'MCP servers', value: data.uniqueMcpServers, sub: `${formatNumber(data.totalMcpCalls)} calls` },
          { label: 'Top tool', value: data.topTool, sub: `${formatNumber(data.nativeTools[0]?.totalCalls || data.mcpServers[0]?.totalCalls || 0)} calls` },
        ].map(s => (
          <div key={s.label} className="card p-5">
            <p className="microlabel">{s.label}</p>
            <p className="mt-3 font-mono text-2xl text-ink tabular-nums leading-none truncate">{s.value}</p>
            {s.sub && <p className="mt-2.5 text-xs text-ink-faint font-mono tabular-nums">{s.sub}</p>}
          </div>
        ))}
      </div>

      <div className="card mb-6">
        <div className="px-5 py-3.5 border-b border-line flex items-center gap-4">
          <h2 className="microlabel">Top 15 tools</h2>
          <div className="flex items-center gap-3 text-xs text-ink-faint font-mono">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{ backgroundColor: chart.claude }} /> native</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{ backgroundColor: MCP_COLOR }} /> MCP</span>
          </div>
        </div>
        <div className="p-5">
          <TopToolsChart data={topTools} />
        </div>
      </div>

      <div className="flex border border-line rounded-sm overflow-hidden mb-4 w-fit">
        {(['native', 'mcp'] as const).map((tab, i) => (
          <button key={tab} onClick={() => setActiveTab(tab)} className={`px-4 py-1.5 font-mono text-[11px] uppercase tracking-[0.1em] transition-colors ${i > 0 ? 'border-l border-line' : ''} ${activeTab === tab ? 'bg-overlay text-claude' : 'text-ink-faint hover:text-ink-dim hover:bg-overlay/50'}`}>
            {tab === 'native' ? `Native tools (${data.uniqueNativeTools})` : `MCP servers (${data.uniqueMcpServers})`}
          </button>
        ))}
      </div>

      {activeTab === 'native' && (
        <div className="card overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-raised border-b border-line">
                {['Tool', 'Calls', 'Sessions', 'Projects', 'Trend (30d)'].map(h => (
                  <th key={h} className={`py-3 px-4 microlabel ${['Calls', 'Sessions', 'Projects'].includes(h) ? 'text-right' : 'text-left'}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.nativeTools.map(tool => <NativeToolRow key={tool.name} tool={tool} maxCalls={nativeMax} />)}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'mcp' && (
        data.mcpServers.length === 0 ? (
          <div className="card p-12 text-center">
            <p className="microlabel">No MCP tool calls</p>
            <p className="text-sm text-ink-dim mt-2">No MCP tool calls detected in session data</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4">
            {data.mcpServers.map((server, i) => <McpServerCard key={server.server} server={server} colorIdx={i} />)}
          </div>
        )
      )}
    </div>
  )
}
