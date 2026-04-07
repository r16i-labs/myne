'use client'

import { useState, useEffect } from 'react'
import type { ToolsData, ToolStats, McpServerStats } from '@/lib/types'
import { formatNumber } from '@/lib/utils'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Cell,
} from 'recharts'

function Sparkline({ data }: { data: Array<{ date: string; count: number }> }) {
  const max = Math.max(...data.map(d => d.count), 1)
  const h = 24, w = 80
  const points = data.map((d, i) => {
    const x = (i / (data.length - 1)) * w
    const y = h - (d.count / max) * h
    return `${x},${y}`
  }).join(' ')
  return (
    <svg width={w} height={h} className="opacity-70">
      <polyline points={points} fill="none" stroke="#3b82f6" strokeWidth="1.5" />
    </svg>
  )
}

const NATIVE_COLORS: Record<string, string> = {
  Bash: '#f59e0b', Read: '#3b82f6', Edit: '#10b981', Write: '#8b5cf6',
  Grep: '#06b6d4', Glob: '#ec4899', Agent: '#f97316', Skill: '#84cc16',
  TodoWrite: '#a78bfa', WebFetch: '#22d3ee', WebSearch: '#fb7185',
}

function toolColor(name: string): string {
  return NATIVE_COLORS[name] || '#64748b'
}

function NativeToolRow({ tool, maxCalls }: { tool: ToolStats; maxCalls: number }) {
  const pct = maxCalls > 0 ? (tool.totalCalls / maxCalls) * 100 : 0
  return (
    <tr className="hover:bg-slate-800/30 transition-colors">
      <td className="py-3 px-4">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: toolColor(tool.name) }} />
          <span className="text-sm font-mono text-slate-200">{tool.name}</span>
        </div>
      </td>
      <td className="py-3 px-4">
        <div className="flex items-center gap-2">
          <div className="flex-1 bg-slate-800 rounded-full h-1.5 w-32">
            <div className="h-1.5 rounded-full" style={{ width: `${pct}%`, backgroundColor: toolColor(tool.name) }} />
          </div>
          <span className="text-sm tabular-nums text-slate-300 w-12 text-right">
            {formatNumber(tool.totalCalls)}
          </span>
        </div>
      </td>
      <td className="py-3 px-4 text-sm text-slate-500 tabular-nums text-right">{tool.sessionCount}</td>
      <td className="py-3 px-4 text-sm text-slate-500 tabular-nums text-right">{tool.projectCount}</td>
      <td className="py-3 px-4"><Sparkline data={tool.callsByDay} /></td>
    </tr>
  )
}

const MCP_COLORS = ['#3b82f6', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b', '#ec4899', '#f97316']

function McpServerCard({ server, colorIdx }: { server: McpServerStats; colorIdx: number }) {
  const color = MCP_COLORS[colorIdx % MCP_COLORS.length]
  const maxCalls = server.tools[0]?.totalCalls || 1
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
            style={{ backgroundColor: `${color}20`, border: `1px solid ${color}40` }}>
            <svg className="w-4 h-4" style={{ color }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-200">{server.displayName}</p>
            <p className="text-xs text-slate-600 font-mono">{server.server}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-lg font-bold tabular-nums" style={{ color }}>{formatNumber(server.totalCalls)}</p>
          <p className="text-xs text-slate-600">total calls</p>
        </div>
      </div>
      <div className="divide-y divide-slate-800/50">
        {server.tools.map(tool => {
          const pct = maxCalls > 0 ? (tool.totalCalls / maxCalls) * 100 : 0
          return (
            <div key={tool.name} className="flex items-center gap-3 px-5 py-2.5">
              <span className="text-xs font-mono text-slate-400 flex-1 truncate">{tool.displayName}</span>
              <div className="w-24 bg-slate-800 rounded-full h-1.5">
                <div className="h-1.5 rounded-full opacity-80" style={{ width: `${pct}%`, backgroundColor: color }} />
              </div>
              <span className="text-xs tabular-nums text-slate-500 w-8 text-right">{tool.totalCalls}</span>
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
        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
        <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false}
          angle={-35} textAnchor="end" interval={0} />
        <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} width={36}
          tickFormatter={v => formatNumber(v)} />
        <Tooltip cursor={{ fill: 'rgba(148,163,184,0.05)' }}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null
            const d = payload[0].payload as { name: string; count: number; isMcp: boolean }
            return (
              <div className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs shadow-lg">
                <p className="text-slate-200 font-mono font-semibold">{d.name}</p>
                <p className="text-slate-400">{d.count.toLocaleString()} calls</p>
                <p className="text-slate-600">{d.isMcp ? 'MCP tool' : 'Native tool'}</p>
              </div>
            )
          }}
        />
        <Bar dataKey="count" radius={[3, 3, 0, 0]} maxBarSize={32}>
          {data.map(entry => (
            <Cell key={entry.name} fill={entry.isMcp ? '#8b5cf6' : '#3b82f6'} fillOpacity={0.85} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

export default function ClaudeToolsPage() {
  const [data, setData] = useState<ToolsData | null>(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'native' | 'mcp'>('native')

  useEffect(() => {
    fetch('/api/claude/tools')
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
          <p className="text-sm text-slate-500 mt-3">Loading tools data...</p>
        </div>
      </div>
    )
  }

  if (!data) return null

  const topTools = [
    ...data.nativeTools.map(t => ({ name: t.name, count: t.totalCalls, isMcp: false })),
    ...data.mcpServers.flatMap(s => s.tools.map(t => ({ name: t.displayName, count: t.totalCalls, isMcp: true }))),
  ].sort((a, b) => b.count - a.count).slice(0, 15)

  const nativeMax = data.nativeTools[0]?.totalCalls || 1

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-xl font-semibold text-slate-100">Tools & MCPs</h1>
        <p className="text-sm text-slate-500 mt-0.5">Usage across all sessions</p>
      </div>

      <div className="grid grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Total calls', value: formatNumber(data.totalCalls), sub: `${formatNumber(data.totalNativeCalls)} native · ${formatNumber(data.totalMcpCalls)} MCP` },
          { label: 'Native tools', value: data.uniqueNativeTools, sub: `${formatNumber(data.totalNativeCalls)} calls` },
          { label: 'MCP servers', value: data.uniqueMcpServers, sub: `${formatNumber(data.totalMcpCalls)} calls` },
          { label: 'Top tool', value: data.topTool, sub: `${formatNumber(data.nativeTools[0]?.totalCalls || data.mcpServers[0]?.totalCalls || 0)} calls` },
        ].map(s => (
          <div key={s.label} className="bg-slate-900 border border-slate-800 rounded-xl px-5 py-4">
            <p className="text-xs text-slate-600 uppercase tracking-wider mb-2">{s.label}</p>
            <p className="text-2xl font-bold text-slate-100 tabular-nums truncate">{s.value}</p>
            {s.sub && <p className="text-xs text-slate-600 mt-1">{s.sub}</p>}
          </div>
        ))}
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 mb-6">
        <div className="flex items-center gap-4 mb-4">
          <h2 className="text-sm font-medium text-slate-300">Top 15 tools</h2>
          <div className="flex items-center gap-3 text-xs text-slate-600">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-blue-500" /> native</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-purple-500" /> MCP</span>
          </div>
        </div>
        <TopToolsChart data={topTools} />
      </div>

      <div className="flex gap-1 mb-4 bg-slate-900 border border-slate-800 rounded-lg p-1 w-fit">
        {(['native', 'mcp'] as const).map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
              activeTab === tab ? 'bg-slate-700 text-slate-100' : 'text-slate-500 hover:text-slate-300'
            }`}>
            {tab === 'native' ? `Native tools (${data.uniqueNativeTools})` : `MCP servers (${data.uniqueMcpServers})`}
          </button>
        ))}
      </div>

      {activeTab === 'native' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-800">
                {['Tool', 'Calls', 'Sessions', 'Projects', 'Trend (30d)'].map(h => (
                  <th key={h} className={`py-3 px-4 text-xs font-medium text-slate-500 uppercase tracking-wider ${
                    ['Calls', 'Sessions', 'Projects'].includes(h) ? 'text-right' : 'text-left'
                  }`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50">
              {data.nativeTools.map(tool => (
                <NativeToolRow key={tool.name} tool={tool} maxCalls={nativeMax} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'mcp' && (
        <>
          {data.mcpServers.length === 0 ? (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-12 text-center">
              <p className="text-slate-500 text-sm">No MCP tool calls detected in session data</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4">
              {data.mcpServers.map((server, i) => (
                <McpServerCard key={server.server} server={server} colorIdx={i} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
