'use client'

import { useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { chart } from '@/lib/theme'
import { formatDuration } from '@/lib/utils'

/**
 * Leash map: how far the agent runs per prompt. x = prompts you typed in a
 * session, y = tool calls per prompt. Quadrants split at the user's own
 * medians, and a trail connects each week's geometric-mean session.
 * Picking a project lights up its sessions against everything else.
 */

export interface LeashPoint {
  id: string
  href: string
  title: string
  /** Things the user typed (prompts + slash commands) */
  prompts: number
  /** Tool calls, including those made inside subagents */
  calls: number
  /** Agent working time — not wall clock, which is mostly idle tabs */
  activeMs: number
  startMs: number
  /** Display name; the project picker groups on it */
  project: string
  color: string
}

type Quadrant = 'handoff' | 'longhaul' | 'quick' | 'pairing'
const QUADRANTS: Record<Quadrant, { name: string; hint: string }> = {
  handoff: { name: 'Hand-off', hint: 'fewer prompts, longer runs' },
  longhaul: { name: 'Long haul', hint: 'more prompts, longer runs' },
  quick: { name: 'Quick ask', hint: 'fewer prompts, shorter runs' },
  pairing: { name: 'Pairing', hint: 'more prompts, shorter runs' },
}

const WEEK_MS = 7 * 24 * 3600 * 1000
const WEEKS = 8
const MIN_TRAIL_SESSIONS = 3
const W = 760, H = 420
const M = { l: 48, r: 18, t: 16, b: 42 }
// Log scale can't show 0 — chat-only sessions sit on the bottom edge
const Y_FLOOR = 0.3
const TICKS = [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000]

const median = (xs: number[]) => {
  if (!xs.length) return 0
  const a = [...xs].sort((x, y) => x - y)
  const m = a.length >> 1
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2
}
const geoMean = (xs: number[]) => Math.exp(xs.reduce((a, x) => a + Math.log(x), 0) / xs.length)
const niceMax = (v: number) => TICKS.find(t => t >= v) ?? v
// Stable -1..1 offset so sessions with the same integer prompt count don't stack
const jitter = (id: string) => {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0
  return ((h & 0xff) / 255) * 2 - 1
}

export default function LeashMap({ points }: { points: LeashPoint[] }) {
  const router = useRouter()
  const wrapRef = useRef<HTMLDivElement>(null)
  const [hover, setHover] = useState<{ i: number; x: number; y: number } | null>(null)
  const [picked, setPicked] = useState<string | null>(null)

  const m = useMemo(() => {
    const now = Date.now()
    const dots = points
      .filter(p => p.prompts > 0 && p.startMs <= now && now - p.startMs < WEEKS * WEEK_MS)
      .map(p => ({ ...p, leash: p.calls / p.prompts, week: Math.floor((now - p.startMs) / WEEK_MS) }))
      .sort((a, b) => b.week - a.week) // older first, so this week draws on top

    const splitX = median(dots.map(d => d.prompts))
    const splitY = median(dots.map(d => d.leash))
    const quadrant = (d: { prompts: number; leash: number }): Quadrant =>
      d.leash > splitY
        ? (d.prompts <= splitX ? 'handoff' : 'longhaul')
        : (d.prompts <= splitX ? 'quick' : 'pairing')

    const xMax = niceMax(Math.max(10, ...dots.map(d => d.prompts)))
    const yMax = niceMax(Math.max(10, ...dots.map(d => d.leash)))
    const xs = (v: number) => M.l + (Math.log(v) / Math.log(xMax)) * (W - M.l - M.r)
    const ys = (v: number) =>
      H - M.b - (Math.log(Math.max(v, Y_FLOOR) / Y_FLOOR) / Math.log(yMax / Y_FLOOR)) * (H - M.t - M.b)

    const trail: { x: number; y: number }[] = []
    for (let w = WEEKS - 1; w >= 0; w--) {
      const ws = dots.filter(d => d.week === w)
      if (ws.length < MIN_TRAIL_SESSIONS) continue
      trail.push({
        x: xs(geoMean(ws.map(d => d.prompts))),
        y: ys(geoMean(ws.map(d => Math.max(d.leash, Y_FLOOR)))),
      })
    }

    const counts = new Map<string, number>()
    for (const d of dots) counts.set(d.project, (counts.get(d.project) ?? 0) + 1)
    const projects = Array.from(counts.entries()).sort((a, b) => b[1] - a[1])

    return {
      dots, splitX, splitY, quadrant, xs, ys, trail, projects,
      xTicks: TICKS.filter(t => t >= 1 && t <= xMax),
      yTicks: TICKS.filter(t => t <= yMax),
    }
  }, [points])

  // A picked project that drops out of the data (e.g. source filter) resets to all
  const project = picked && m.projects.some(([p]) => p === picked) ? picked : null

  // Side panel compares a selection against a reference: this week vs 6–8
  // weeks ago, or the picked project vs all projects.
  const panel = useMemo(() => {
    const sel = project ? m.dots.filter(d => d.project === project) : m.dots.filter(d => d.week === 0)
    const ref = project ? m.dots : m.dots.filter(d => d.week >= WEEKS - 2)
    const share = (arr: typeof sel, q: Quadrant) => arr.length ? arr.filter(d => m.quadrant(d) === q).length / arr.length : 0
    return {
      med: median(sel.map(d => d.leash)),
      refMed: median(ref.map(d => d.leash)),
      hasRef: ref.length > 0,
      mix: (Object.keys(QUADRANTS) as Quadrant[]).map(q => ({ q, now: share(sel, q), then: share(ref, q) })),
      longest: sel.reduce<(typeof sel)[number] | null>((b, d) => (!b || d.leash > b.leash ? d : b), null),
      ring: project && sel.length ? {
        x: m.xs(geoMean(sel.map(d => d.prompts))),
        y: m.ys(geoMean(sel.map(d => Math.max(d.leash, Y_FLOOR)))),
      } : null,
      scope: project ? project.split('/').pop() : 'last 7 days',
      refLabel: project ? 'across all projects' : 'six to eight weeks ago',
      mixLabels: project ? ['project', 'all'] : ['now', 'then'],
    }
  }, [m, project])

  if (m.dots.length < MIN_TRAIL_SESSIONS) {
    return (
      <div className="flex flex-col items-center justify-center py-14 text-center">
        <p className="microlabel">Not enough sessions yet</p>
        <p className="text-sm text-ink-dim mt-2">The leash map needs a few sessions from the last 8 weeks</p>
      </div>
    )
  }

  const { dots, xs, ys } = m
  const hovered = hover ? dots[hover.i] : null
  const textStyle = { fontFamily: 'var(--font-mono)' }
  const corners: [Quadrant, number, number, 'start' | 'end'][] = [
    ['handoff', M.l + 10, M.t + 14, 'start'],
    ['longhaul', W - M.r - 10, M.t + 14, 'end'],
    ['quick', M.l + 10, H - M.b - 22, 'start'],
    ['pairing', W - M.r - 10, H - M.b - 22, 'end'],
  ]

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_240px]">
      <div ref={wrapRef} className="relative min-w-0 p-3 border-b lg:border-b-0 lg:border-r border-line">
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img"
          aria-label={`Scatter of ${dots.length} sessions by prompts and tool calls per prompt`}>
          {m.xTicks.map(t => (
            <g key={`x${t}`}>
              <line x1={xs(t)} x2={xs(t)} y1={M.t} y2={H - M.b} stroke={chart.grid} />
              <text x={xs(t)} y={H - M.b + 16} fill={chart.axis} fontSize={10} textAnchor="middle" style={textStyle}>{t}</text>
            </g>
          ))}
          {m.yTicks.map(t => (
            <g key={`y${t}`}>
              <line x1={M.l} x2={W - M.r} y1={ys(t)} y2={ys(t)} stroke={chart.grid} />
              <text x={M.l - 8} y={ys(t) + 3.5} fill={chart.axis} fontSize={10} textAnchor="end" style={textStyle}>{t}</text>
            </g>
          ))}
          <text x={(M.l + W - M.r) / 2} y={H - 6} fill={chart.axis} fontSize={10} textAnchor="middle" letterSpacing="0.14em" style={textStyle}>
            YOUR PROMPTS PER SESSION →
          </text>
          <text x={12} y={(M.t + H - M.b) / 2} fill={chart.axis} fontSize={10} textAnchor="middle" letterSpacing="0.14em" style={textStyle}
            transform={`rotate(-90 12 ${(M.t + H - M.b) / 2})`}>
            TOOL CALLS PER PROMPT →
          </text>

          <line x1={xs(Math.max(1, m.splitX))} x2={xs(Math.max(1, m.splitX))} y1={M.t} y2={H - M.b} stroke={chart.tooltipBorder} strokeDasharray="3 4" />
          <line x1={M.l} x2={W - M.r} y1={ys(m.splitY)} y2={ys(m.splitY)} stroke={chart.tooltipBorder} strokeDasharray="3 4" />
          {corners.map(([q, x, y, anchor]) => (
            <g key={q}>
              <text x={x} y={y} fill={chart.tooltipText} fillOpacity={0.75} fontSize={10.5} textAnchor={anchor} letterSpacing="0.14em" style={textStyle}>
                {QUADRANTS[q].name.toUpperCase()}
              </text>
              <text x={x} y={y + 14} fill={chart.axis} fontSize={10} textAnchor={anchor}>{QUADRANTS[q].hint}</text>
            </g>
          ))}

          {dots.map((d, i) => {
            const off = project !== null && d.project !== project
            // In project view every selected session is lit, whatever its week
            const lit = project ? !off : d.week === 0
            return (
              <circle
                key={d.id}
                cx={xs(d.prompts) + jitter(d.id) * 4}
                cy={ys(d.leash)}
                r={Math.min(9, 2.5 + Math.sqrt(Math.max(0, d.activeMs) / 60000) * 0.9)}
                fill={d.color}
                fillOpacity={off ? 0.03 : lit ? 0.45 : 0.12}
                stroke={d.color}
                strokeOpacity={off ? 0.1 : lit ? 1 : 0.35}
                strokeWidth={lit ? 1.4 : 1}
                pointerEvents={off ? 'none' : undefined}
                className="cursor-pointer"
                onPointerMove={e => {
                  const r = wrapRef.current?.getBoundingClientRect()
                  if (r) setHover({ i, x: e.clientX - r.left, y: e.clientY - r.top })
                }}
                onPointerLeave={() => setHover(null)}
                onClick={() => router.push(d.href)}
              />
            )
          })}

          {panel.ring && (
            <g pointerEvents="none">
              <circle cx={panel.ring.x} cy={panel.ring.y} r={9} fill="none" stroke={chart.tooltipText} strokeWidth={1.5} />
              <circle cx={panel.ring.x} cy={panel.ring.y} r={2.5} fill={chart.tooltipText} />
              <text x={panel.ring.x + 14} y={panel.ring.y + 4} fill={chart.tooltipText} fontSize={10.5} letterSpacing="0.1em" style={textStyle}>
                TYPICAL SESSION
              </text>
            </g>
          )}
          {!project && m.trail.length > 1 && (
            <polyline points={m.trail.map(p => `${p.x},${p.y}`).join(' ')} fill="none"
              stroke={chart.tooltipText} strokeOpacity={0.55} strokeWidth={1.2} pointerEvents="none" />
          )}
          {!project && m.trail.map((p, i) => {
            const last = i === m.trail.length - 1
            return (
              <g key={i} pointerEvents="none">
                <circle cx={p.x} cy={p.y} r={last ? 5 : 2.6} fill={last ? chart.tooltipText : chart.tooltipBg}
                  stroke={chart.tooltipText} strokeOpacity={0.35 + 0.65 * (i / Math.max(1, m.trail.length - 1))} strokeWidth={1.3} />
                {last && (
                  <text x={p.x + 12} y={p.y + 4} fill={chart.tooltipText} fontSize={10.5} letterSpacing="0.1em" style={textStyle}>THIS WEEK</text>
                )}
              </g>
            )
          })}
        </svg>

        <p className="px-2 pb-1 text-[11px] text-ink-faint font-mono">
          {project
            ? 'Split at your medians across all projects · dot size = agent working time · ring = this project’s typical session'
            : 'Split at your medians · dot size = agent working time · faded = earlier weeks · line = weekly average'}
        </p>

        {hovered && hover && (
          <div
            className="absolute z-10 pointer-events-none max-w-[280px] bg-overlay border border-line-strong rounded-sm px-3 py-2 text-xs"
            style={{
              left: Math.min(hover.x + 14, (wrapRef.current?.clientWidth ?? 0) - 290),
              top: hover.y + 14,
            }}
          >
            <p className="text-ink line-clamp-2">{hovered.title || 'Untitled session'}</p>
            <p className="text-ink-faint font-mono mt-1 truncate">{hovered.project}</p>
            <p className="text-ink-faint font-mono tabular-nums mt-0.5">
              {hovered.prompts} prompt{hovered.prompts !== 1 ? 's' : ''} · {hovered.leash.toFixed(1)} calls/prompt · {formatDuration(hovered.activeMs)} working
            </p>
            <p className="text-ink-faint font-mono mt-0.5">
              {QUADRANTS[m.quadrant(hovered)].name} · {hovered.week === 0 ? 'this week' : `${hovered.week}w ago`}
            </p>
          </div>
        )}
      </div>

      <aside className="min-w-0 p-5 grid grid-cols-1 gap-6 content-start">
        <label className="min-w-0 grid gap-1.5">
          <span className="microlabel">Project</span>
          <select
            value={project ?? ''}
            onChange={e => setPicked(e.target.value || null)}
            className="w-full min-w-0 truncate bg-overlay border border-line rounded-sm px-2 py-1.5 text-xs font-mono text-ink-dim hover:border-line-strong focus:border-line-strong focus:outline-hidden transition-colors"
          >
            <option value="">All projects</option>
            {m.projects.map(([p, n]) => <option key={p} value={p}>{p} · {n}</option>)}
          </select>
        </label>

        <div>
          <p className="microlabel truncate">Median leash · {panel.scope}</p>
          <p className="font-mono text-2xl text-ink tabular-nums mt-1">
            {panel.med.toFixed(1)}<span className="text-xs text-ink-faint"> calls/prompt</span>
          </p>
          {panel.hasRef && (
            <p className="text-[11px] text-ink-faint font-mono tabular-nums mt-0.5">
              vs {panel.refMed.toFixed(1)} {panel.refLabel}
            </p>
          )}
        </div>

        <div className="grid gap-2">
          <p className="microlabel">Session mix · <span className="text-ink-dim">{panel.mixLabels[0]}</span> / {panel.mixLabels[1]}</p>
          {panel.mix.map(({ q, now, then }) => (
            <div key={q} className="grid grid-cols-[76px_1fr_32px] items-center gap-2 text-xs text-ink-dim">
              <span>{QUADRANTS[q].name}</span>
              <span className="grid gap-0.5">
                <i className="block h-1 rounded-xs bg-ink-dim" style={{ width: `${Math.max(2, now * 100)}%` }} />
                <i className="block h-1 rounded-xs bg-line-strong" style={{ width: `${Math.max(2, then * 100)}%` }} />
              </span>
              <span className="text-right font-mono text-[11px] text-ink-faint tabular-nums">{Math.round(now * 100)}%</span>
            </div>
          ))}
        </div>

        {panel.longest && (
          <div>
            <p className="microlabel mb-1.5 truncate">Longest leash · {panel.scope}</p>
            <Link href={panel.longest.href} className="text-sm text-ink hover:underline underline-offset-4 line-clamp-2">
              {panel.longest.title || 'Untitled session'}
            </Link>
            <p className="text-[11px] text-ink-faint font-mono tabular-nums mt-0.5">
              {panel.longest.prompts} prompt{panel.longest.prompts !== 1 ? 's' : ''} · {Math.round(panel.longest.leash)} calls each
            </p>
          </div>
        )}
      </aside>
    </div>
  )
}
