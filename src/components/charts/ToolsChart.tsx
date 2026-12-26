'use client'

import { useEffect, useState } from 'react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts'
import { chart } from '@/lib/theme'

interface ToolsChartProps {
  data: Array<{ name: string; count: number }>
}

const CustomTooltip = ({ active, payload }: {
  active?: boolean
  payload?: Array<{ value: number }>
}) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-overlay border border-line-strong rounded-sm px-3 py-2 text-xs font-mono">
      <span className="text-ink tabular-nums">{payload[0].value.toLocaleString()} calls</span>
    </div>
  )
}

export default function ToolsChart({ data }: ToolsChartProps) {
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  if (!mounted) {
    return <div className="h-64 bg-overlay/40 rounded-sm animate-pulse" />
  }

  const topTools = data.slice(0, 10)
  const chartHeight = topTools.length * 32 + 16

  return (
    <ResponsiveContainer width="100%" height={chartHeight}>
      <BarChart
        layout="vertical"
        data={topTools}
        margin={{ top: 0, right: 24, bottom: 0, left: 8 }}
      >
        <CartesianGrid stroke={chart.grid} horizontal={false} />
        <XAxis
          type="number"
          tick={{ fontSize: 11, fill: chart.axis, fontFamily: 'var(--font-mono)' }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          type="category"
          dataKey="name"
          tick={{ fontSize: 11, fill: chart.axis, fontFamily: 'var(--font-mono)' }}
          axisLine={false}
          tickLine={false}
          width={96}
          interval={0}
        />
        <Tooltip content={<CustomTooltip />} cursor={{ fill: chart.grid, fillOpacity: 0.35 }} />
        <Bar dataKey="count" radius={[0, 2, 2, 0]} maxBarSize={18}>
          {topTools.map((_, i) => (
            <Cell key={i} fill={chart.series[i % chart.series.length]} fillOpacity={0.9} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
