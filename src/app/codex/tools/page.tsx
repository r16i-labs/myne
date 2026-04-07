'use client'

import { useState, useEffect } from 'react'
import type { CodexToolsData } from '@/lib/types'
import { formatNumber } from '@/lib/utils'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Cell,
} from 'recharts'

const NATIVE_COLOR = '#10b981'   // green — built-in tools
const MCP_COLOR    = '#8b5cf6'   // purple — dynamic / MCP tools

function toolColor(isMcp: boolean) {
  return isMcp ? MCP_COLOR : NATIVE_COLOR
}

interface ToolEntry { name: string; totalCalls: number; isMcp: boolean }

function TopToolsChart({ tools }: { tools: ToolEntry[] }) {
  const top = tools.slice(0, 12)
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={top} margin={{ top: 4, right: 12, bottom: 44, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
        <XAxis
          dataKey="name"
          tick={{ fontSize: 10, fill: '#64748b' }}
          axisLine={false}
          tickLine={false}
          angle={-35}
          textAnchor="end"
          interval={0}
        />
        <YAxis
          tick={{ fontSize: 11, fill: '#64748b' }}
          axisLine={false}
          tickLine={false}
          width={36}
          tickFormatter={(v: number) => formatNumber(v)}
        />
        <Tooltip
          cursor={{ fill: 'rgba(148,163,184,0.05)' }}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null
            const d = payload[0].payload as ToolEntry
            return (
              <div className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs shadow-lg">
                <p className="text-slate-200 font-mono font-semibold">{d.name}</p>
                <p className="text-slate-400">{d.totalCalls.toLocaleString()} calls</p>
                <p style={{ color: toolColor(d.isMcp) }} className="mt-0.5">
                  {d.isMcp ? 'MCP / dynamic tool' : 'Native built-in tool'}
                </p>
              </div>
            )
          }}
        />
        <Bar dataKey="totalCalls" radius={[3, 3, 0, 0]} maxBarSize={32}>
          {top.map(entry => (
            <Cell key={entry.name} fill={toolColor(entry.isMcp)} fillOpacity={0.85} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

export default function CodexToolsPage() {
  const [data, setData] = useState<CodexToolsData | null>(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'all' | 'native' | 'mcp'>('all')

  useEffect(() => {
    fetch('/api/codex/tools')
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then(json => { if ('tools' in json) setData(json) })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-64">
        <div className="text-center">
          <div className="inline-block w-6 h-6 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-slate-500 mt-3">Loading tools data…</p>
        </div>
      </div>
    )
  }

  if (!data) return null

  const nativeTools = data.tools.filter(t => !t.isMcp)
  const mcpTools    = data.tools.filter(t =>  t.isMcp)
  const visibleTools =
    activeTab === 'native' ? nativeTools :
    activeTab === 'mcp'    ? mcpTools :
    data.tools
  const maxCalls = data.tools[0]?.totalCalls || 1

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-xl font-semibold text-slate-100">Tools</h1>
        <p className="text-sm text-slate-500 mt-0.5">Tool call usage across all Codex sessions</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Total calls',   value: formatNumber(data.totalCalls),       sub: undefined },
          { label: 'Native tools',  value: nativeTools.length,                  sub: `${formatNumber(data.totalNativeCalls)} calls`, color: NATIVE_COLOR },
          { label: 'MCP / dynamic', value: mcpTools.length,                     sub: `${formatNumber(data.totalMcpCalls)} calls`,   color: MCP_COLOR },
          { label: 'Top tool',      value: data.topTool,                        sub: `${formatNumber(data.tools[0]?.totalCalls ?? 0)} calls` },
        ].map(s => (
          <div key={s.label} className="bg-slate-900 border border-slate-800 rounded-xl px-5 py-4">
            <div className="flex items-center gap-2 mb-2">
              {s.color && <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: s.color }} />}
              <p className="text-xs text-slate-600 uppercase tracking-wider">{s.label}</p>
            </div>
            <p className="text-2xl font-bold text-slate-100 tabular-nums truncate">{s.value}</p>
            {s.sub && <p className="text-xs text-slate-600 mt-1">{s.sub}</p>}
          </div>
        ))}
      </div>

      {/* Chart */}
      {data.tools.length > 0 && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 mb-6">
          <div className="flex items-center gap-4 mb-4">
            <h2 className="text-sm font-medium text-slate-300">Top tools by call count</h2>
            <div className="flex items-center gap-3 text-xs text-slate-500">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: NATIVE_COLOR }} />
                native
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: MCP_COLOR }} />
                MCP / dynamic
              </span>
            </div>
          </div>
          <TopToolsChart tools={data.tools} />
        </div>
      )}

      {/* Tab filter + table */}
      <div className="flex gap-1 mb-4 bg-slate-900 border border-slate-800 rounded-lg p-1 w-fit">
        {([
          { id: 'all',    label: `All (${data.tools.length})` },
          { id: 'native', label: `Native (${nativeTools.length})` },
          { id: 'mcp',    label: `MCP (${mcpTools.length})` },
        ] as const).map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? 'bg-slate-700 text-slate-100'
                : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-800">
              {['Tool', 'Type', 'Calls', 'Sessions'].map(h => (
                <th
                  key={h}
                  className={`py-3 px-4 text-xs font-medium text-slate-500 uppercase tracking-wider ${
                    h === 'Tool' || h === 'Type' ? 'text-left' : 'text-right'
                  }`}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/50">
            {visibleTools.map(tool => {
              const pct = (tool.totalCalls / maxCalls) * 100
              const color = toolColor(tool.isMcp)
              return (
                <tr key={tool.name} className="hover:bg-slate-800/30 transition-colors">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: color }} />
                      <span className="text-sm font-mono text-slate-200">{tool.name}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className="text-xs px-2 py-0.5 rounded-full font-medium"
                      style={{
                        backgroundColor: `${color}20`,
                        color,
                        border: `1px solid ${color}40`,
                      }}
                    >
                      {tool.isMcp ? 'MCP' : 'native'}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-2">
                      <div className="w-32 bg-slate-800 rounded-full h-1.5">
                        <div
                          className="h-1.5 rounded-full"
                          style={{ width: `${pct}%`, backgroundColor: color }}
                        />
                      </div>
                      <span className="text-sm tabular-nums text-slate-300 w-12 text-right">
                        {formatNumber(tool.totalCalls)}
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-sm text-slate-500 tabular-nums text-right">
                    {tool.sessionCount}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
