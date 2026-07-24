'use client'

import { useEffect, useState } from 'react'

interface StatCardProps {
  label: string
  value: string | number
  sub?: string
  accent?: boolean
  icon?: React.ReactNode
}

function parseValue(value: string | number) {
  const text = String(value)
  const match = text.match(/^([\d,]+(?:\.\d+)?)([KMB]?)$/)
  if (!match) return null

  return {
    target: Number(match[1].replaceAll(',', '')),
    suffix: match[2],
    decimals: match[1].includes('.') ? match[1].split('.')[1].length : 0,
  }
}

function AnimatedValue({ value }: { value: string | number }) {
  const parsed = parseValue(value)
  const [display, setDisplay] = useState(parsed ? `0${parsed.suffix}` : String(value))

  useEffect(() => {
    const next = parseValue(value)
    if (!next) {
      setDisplay(String(value))
      return
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setDisplay(String(value))
      return
    }

    const started = performance.now()
    let frame = 0

    const tick = (now: number) => {
      const progress = Math.min((now - started) / 720, 1)
      const eased = 1 - Math.pow(1 - progress, 4)
      const current = next.target * eased
      setDisplay(`${current.toFixed(next.decimals)}${next.suffix}`)
      if (progress < 1) frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value])

  return <span aria-label={String(value)}>{display}</span>
}

export default function StatCard({ label, value, sub }: StatCardProps) {
  return (
    <div className="card data-card p-5">
      <p className="microlabel">{label}</p>
      <p className="mt-3 font-mono text-[1.7rem] font-medium tracking-[-0.045em] text-ink tabular-nums leading-none">
        <AnimatedValue value={value} />
      </p>
      {sub && <p className="mt-2.5 text-xs text-ink-faint font-mono truncate" title={sub}>{sub}</p>}
    </div>
  )
}
