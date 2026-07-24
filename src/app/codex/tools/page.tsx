'use client'

import { useState } from 'react'
import { useData } from '@/contexts/DataContext'
import { formatNumber } from '@/lib/utils'
import { chart } from '@/lib/theme'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Cell,
} from 'recharts'

const NATIVE_COLOR = chart.codex
const MCP_COLOR    = chart.series[4]

function toolColor(isMcp: boolean) {
  return isMcp ? MCP_COLOR : NATIVE_COLOR
}

interface ToolEntry { name: string; totalCalls: number; isMcp: boolean }

function TopToolsChart({ tools }: { tools: ToolEntry[] }) {
  const top = tools.slice(0, 12)
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={top} margin={{ top: 4, right: 12, bottom: 44, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={chart.grid} vertical={false} />
        <XAxis dataKey="name" tick={{ fontSize: 10, fill: chart.axis }} axisLine={false} tickLine={false}
          angle={-35} textAnchor="end" interval={0} />
        <YAxis tick={{ fontSize: 11, fill: chart.axis }} axisLine={false} tickLine={false} width={36}
          tickFormatter={(v: number) => formatNumber(v)} />
        <Tooltip
          cursor={{ fill: 'rgb(38 34 28 / 0.4)' }}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null
            const d = payload[0].payload as ToolEntry
            return (
              <div className="bg-overlay border border-line-strong rounded px-3 py-2 text-xs font-mono">
                <p className="text-ink">{d.name}</p>
                <p className="text-ink-dim tabular-nums">{d.totalCalls.toLocaleString()} calls</p>
                <p style={{ color: toolColor(d.isMcp) }} className="mt-0.5">
                  {d.isMcp ? 'MCP / dynamic tool' : 'Native built-in tool'}
                </p>
              </div>
            )
          }}
        />
        <Bar dataKey="totalCalls" maxBarSize={32}>
          {top.map(entry => (
            <Cell key={entry.name} fill={toolColor(entry.isMcp)} fillOpacity={0.85} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

export default function CodexToolsPage() {
  const { codex } = useData()
  const data = codex.data?.tools
  const [activeTab, setActiveTab] = useState<'all' | 'native' | 'mcp'>('all')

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
        <h1 className="font-display text-3xl text-ink">Tools</h1>
        <p className="text-sm text-ink-dim mt-1">Tool call usage across all Codex sessions</p>
      </div>

      <div className="grid grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Total calls',   value: formatNumber(data.totalCalls),       sub: undefined, color: undefined },
          { label: 'Native tools',  value: nativeTools.length,                  sub: `${formatNumber(data.totalNativeCalls)} calls`, color: NATIVE_COLOR },
          { label: 'MCP / dynamic', value: mcpTools.length,                     sub: `${formatNumber(data.totalMcpCalls)} calls`,   color: MCP_COLOR },
          { label: 'Top tool',      value: data.topTool,                        sub: `${formatNumber(data.tools[0]?.totalCalls ?? 0)} calls`, color: undefined },
        ].map(s => (
          <div key={s.label} className="card p-5">
            <div className="flex items-center gap-2">
              {s.color && <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: s.color }} />}
              <p className="microlabel">{s.label}</p>
            </div>
            <p className="mt-3 font-mono text-2xl text-ink tabular-nums leading-none truncate">{s.value}</p>
            {s.sub && <p className="mt-2.5 text-xs text-ink-faint font-mono tabular-nums">{s.sub}</p>}
          </div>
        ))}
      </div>

      {data.tools.length > 0 && (
        <div className="card mb-6">
          <div className="px-5 py-3.5 border-b border-line flex items-center gap-4">
            <h2 className="microlabel">Top tools by call count</h2>
            <div className="flex items-center gap-3 text-xs text-ink-faint font-mono">
              <span className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: NATIVE_COLOR }} />
                native
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: MCP_COLOR }} />
                MCP / dynamic
              </span>
            </div>
          </div>
          <div className="p-5">
            <TopToolsChart tools={data.tools} />
          </div>
        </div>
      )}

      <div className="flex items-center border border-line rounded overflow-hidden mb-4 w-fit">
        {([
          { id: 'all',    label: `All (${data.tools.length})` },
          { id: 'native', label: `Native (${nativeTools.length})` },
          { id: 'mcp',    label: `MCP (${mcpTools.length})` },
        ] as const).map((tab, i) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.1em] transition-colors ${
              i > 0 ? 'border-l border-line' : ''
            } ${
              activeTab === tab.id
                ? 'bg-overlay text-codex'
                : 'text-ink-faint hover:text-ink-dim hover:bg-overlay/50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="card overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-line bg-raised">
              {['Tool', 'Type', 'Calls', 'Sessions'].map(h => (
                <th key={h} className={`py-3 px-4 microlabel font-normal ${h === 'Tool' || h === 'Type' ? 'text-left' : 'text-right'}`}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {visibleTools.map(tool => {
              const pct = (tool.totalCalls / maxCalls) * 100
              const color = toolColor(tool.isMcp)
              return (
                <tr key={tool.name} className="hover:bg-overlay/60 transition-colors">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: color }} />
                      <span className="text-sm font-mono text-ink">{tool.name}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <span className="font-mono text-[11px] px-1.5 py-0.5 rounded border"
                      style={{ backgroundColor: `${color}1a`, color, borderColor: `${color}40` }}>
                      {tool.isMcp ? 'MCP' : 'native'}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-2">
                      <div className="w-32 bg-overlay h-1.5">
                        <div className="h-1.5" style={{ width: `${pct}%`, backgroundColor: color }} />
                      </div>
                      <span className="text-sm font-mono tabular-nums text-ink-dim w-12 text-right">{formatNumber(tool.totalCalls)}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-sm text-ink-faint font-mono tabular-nums text-right">{tool.sessionCount}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
