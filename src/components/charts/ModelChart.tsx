'use client'

import { useEffect, useState } from 'react'
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts'
import { formatNumber, shortModelName } from '@/lib/utils'
import { chart } from '@/lib/theme'

interface ModelChartProps {
  data: Array<{ model: string; sessions: number; outputTokens: number }>
}

const CustomTooltip = ({ active, payload }: {
  active?: boolean
  payload?: Array<{ name: string; value: number; payload: { outputTokens: number; models: string[] } }>
}) => {
  if (!active || !payload?.length) return null
  const item = payload[0]
  return (
    <div className="bg-overlay border border-line-strong rounded-sm px-3 py-2 text-xs font-mono">
      <p className="text-ink">{item.name}</p>
      <p className="text-ink-faint tabular-nums">{item.value} sessions</p>
      <p className="text-ink-faint tabular-nums">{formatNumber(item.payload.outputTokens)} output tokens</p>
      {item.payload.models.length > 1 && (
        <p className="text-ink-faint mt-1">{item.payload.models.join(', ')}</p>
      )}
    </div>
  )
}

export default function ModelChart({ data }: ModelChartProps) {
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  if (!mounted) {
    return <div className="h-64 bg-overlay/40 rounded-sm animate-pulse" />
  }

  // Merge model versions that share a display name (e.g. claude-opus-4-8 and
  // claude-opus-4-6 are both "Opus") into a single slice.
  const byName = new Map<string, { name: string; sessions: number; outputTokens: number; models: string[] }>()
  for (const d of data) {
    const name = shortModelName(d.model)
    const agg = byName.get(name)
    if (agg) {
      agg.sessions += d.sessions
      agg.outputTokens += d.outputTokens
      agg.models.push(d.model)
    } else {
      byName.set(name, { name, sessions: d.sessions, outputTokens: d.outputTokens, models: [d.model] })
    }
  }
  const chartData = Array.from(byName.values()).sort((a, b) => b.sessions - a.sessions)

  return (
    <ResponsiveContainer width="100%" height={240}>
      <PieChart>
        <Pie
          data={chartData}
          cx="50%"
          cy="50%"
          innerRadius={60}
          outerRadius={90}
          paddingAngle={3}
          dataKey="sessions"
          stroke="none"
        >
          {chartData.map((_, i) => (
            <Cell key={i} fill={chart.series[i % chart.series.length]} fillOpacity={0.9} />
          ))}
        </Pie>
        <Tooltip content={<CustomTooltip />} />
        <Legend itemSorter={null}
          iconType="circle"
          iconSize={8}
          wrapperStyle={{ fontSize: 11, color: chart.axis, fontFamily: 'var(--font-mono)' }}
        />
      </PieChart>
    </ResponsiveContainer>
  )
}
