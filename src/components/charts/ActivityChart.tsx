'use client'

import { useEffect, useState } from 'react'
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts'
import type { DayStats } from '@/lib/types'
import { formatNumber } from '@/lib/utils'
import { chart } from '@/lib/theme'

interface ActivityChartProps {
  data: DayStats[]
}

const TICK = { fontSize: 11, fill: chart.axis, fontFamily: 'var(--font-mono)' }

const CustomTooltip = ({ active, payload, label }: {
  active?: boolean
  payload?: Array<{ name: string; value: number; color: string }>
  label?: string
}) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-overlay border border-line-strong rounded-sm px-3 py-2 text-xs font-mono">
      <p className="text-ink-faint mb-1">{label}</p>
      {payload.map(p => (
        <p key={p.name} style={{ color: p.color }}>
          {p.name}: <span className="tabular-nums">{formatNumber(p.value)}</span>
        </p>
      ))}
    </div>
  )
}

export default function ActivityChart({ data }: ActivityChartProps) {
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  if (!mounted) {
    return <div className="h-64 bg-overlay/40 rounded-sm animate-pulse" />
  }

  // Show last 30 days, format dates
  const formatted = data.slice(-30).map(d => ({
    ...d,
    label: new Date(d.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    tokens: d.inputTokens + d.outputTokens,
  }))

  return (
    <ResponsiveContainer width="100%" height={240}>
      <ComposedChart data={formatted} margin={{ top: 4, right: 12, bottom: 0, left: 0 }}>
        <CartesianGrid stroke={chart.grid} vertical={false} />
        <XAxis
          dataKey="label"
          tick={TICK}
          axisLine={false}
          tickLine={false}
          interval="preserveStartEnd"
        />
        <YAxis
          yAxisId="left"
          tick={TICK}
          axisLine={false}
          tickLine={false}
          width={28}
        />
        <YAxis
          yAxisId="right"
          orientation="right"
          tick={TICK}
          axisLine={false}
          tickLine={false}
          width={40}
          tickFormatter={v => formatNumber(v)}
        />
        <Tooltip content={<CustomTooltip />} cursor={{ fill: chart.grid, fillOpacity: 0.35 }} />
        <Legend itemSorter={null}
          wrapperStyle={{ fontSize: 11, color: chart.axis, fontFamily: 'var(--font-mono)', paddingTop: 8 }}
        />
        <Bar
          yAxisId="left"
          dataKey="count"
          name="Sessions"
          fill={chart.claude}
          radius={[2, 2, 0, 0]}
          maxBarSize={24}
          opacity={0.9}
          isAnimationActive
          animationDuration={850}
          animationEasing="ease-out"
        />
        <Line
          yAxisId="right"
          type="monotone"
          dataKey="tokens"
          name="Tokens"
          stroke={chart.series[1]}
          strokeWidth={2}
          dot={false}
          activeDot={{ r: 4, fill: chart.series[1] }}
          isAnimationActive
          animationDuration={1050}
          animationEasing="ease-out"
        />
      </ComposedChart>
    </ResponsiveContainer>
  )
}
