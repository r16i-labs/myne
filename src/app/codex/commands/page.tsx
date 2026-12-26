'use client'

import { useState, useEffect } from 'react'
import { useData } from '@/contexts/DataContext'
import type { ShellCommandCategory, ShellCommandPattern } from '@/lib/types'
import { formatNumber } from '@/lib/utils'
import { chart } from '@/lib/theme'

// Category → chart palette color (theme.ts is the only source of chart colors).
const CATEGORY_META: Record<string, { label: string; color: string }> = {
  'file-read':      { label: 'File Read',      color: chart.series[3] },
  'search':         { label: 'Search',         color: chart.series[4] },
  'git':            { label: 'Git',            color: chart.series[1] },
  'package':        { label: 'Package Mgmt',   color: chart.series[5] },
  'script':         { label: 'Script / REPL',  color: chart.series[2] },
  'build':          { label: 'Build / Test',   color: chart.series[0] },
  'text-transform': { label: 'Text Transform', color: chart.series[1] },
  'other':          { label: 'Other',          color: chart.axis },
}

const TOOL_META: Record<string, { label: string; color: string; description: string }> = {
  exec_command:  { label: 'exec_command',  color: chart.codex,     description: 'Agentic loop — preferred, safer method' },
  shell:         { label: 'shell',         color: chart.series[1], description: 'Direct shell access via bash -lc' },
  shell_command: { label: 'shell_command', color: chart.series[5], description: 'Raw shell command access' },
}

function toolColor(name: string) { return TOOL_META[name]?.color ?? chart.axis }
function toolLabel(name: string) { return TOOL_META[name]?.label ?? name }
function catColor(name: string) { return CATEGORY_META[name]?.color ?? chart.axis }
function catLabel(name: string) { return CATEGORY_META[name]?.label ?? name }

function ToolBadge({ name }: { name: string }) {
  const color = toolColor(name)
  const meta = TOOL_META[name]
  return (
    <span className="inline-flex items-center font-mono text-[11px] px-1.5 py-0.5 rounded-sm border"
      style={{ backgroundColor: `${color}1a`, color, borderColor: `${color}40` }}
      title={meta?.description}>
      {toolLabel(name)}
    </span>
  )
}

function CategoryBadge({ name }: { name: string }) {
  const color = catColor(name)
  return (
    <span className="inline-flex items-center font-mono text-[11px] px-1.5 py-0.5 rounded-sm border"
      style={{ backgroundColor: `${color}1a`, color, borderColor: `${color}40` }}>
      {catLabel(name)}
    </span>
  )
}

function ToolBreakdownBar({ toolBreakdown, total }: { toolBreakdown: Array<{ tool: string; count: number }>; total: number }) {
  return (
    <div>
      <div className="flex h-2 overflow-hidden gap-px">
        {toolBreakdown.map(t => {
          const pct = total > 0 ? (t.count / total) * 100 : 0
          if (pct < 0.5) return null
          return <div key={t.tool} style={{ width: `${pct}%`, backgroundColor: toolColor(t.tool) }} title={`${toolLabel(t.tool)}: ${t.count.toLocaleString()} calls (${pct.toFixed(1)}%)`} />
        })}
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-1.5 mt-3">
        {toolBreakdown.map(t => {
          const pct = total > 0 ? (t.count / total) * 100 : 0
          const color = toolColor(t.tool)
          return (
            <div key={t.tool} className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
              <span className="font-mono text-xs text-ink-dim">{toolLabel(t.tool)}</span>
              <span className="font-mono text-xs tabular-nums" style={{ color }}>{formatNumber(t.count)}</span>
              <span className="font-mono text-xs tabular-nums text-ink-faint">{pct.toFixed(1)}%</span>
              <span className="text-xs text-ink-faint hidden sm:inline">— {TOOL_META[t.tool]?.description ?? ''}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function CategoryBreakdownBar({ categories, total }: { categories: ShellCommandCategory[]; total: number }) {
  return (
    <div>
      <div className="flex h-2 overflow-hidden gap-px">
        {categories.map(cat => {
          const pct = total > 0 ? (cat.count / total) * 100 : 0
          if (pct < 0.5) return null
          return <div key={cat.name} style={{ width: `${pct}%`, backgroundColor: catColor(cat.name) }} title={`${catLabel(cat.name)}: ${cat.count.toLocaleString()} calls (${pct.toFixed(1)}%)`} />
        })}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-3">
        {categories.map(cat => {
          const pct = total > 0 ? (cat.count / total) * 100 : 0
          return (
            <div key={cat.name} className="flex items-center gap-1.5 text-xs text-ink-faint">
              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: catColor(cat.name) }} />
              <span className="text-ink-dim">{catLabel(cat.name)}</span>
              <span className="font-mono tabular-nums text-ink-faint">{pct.toFixed(1)}%</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function CategoryCard({ cat, total }: { cat: ShellCommandCategory; total: number }) {
  const pct = total > 0 ? (cat.count / total) * 100 : 0
  const color = catColor(cat.name)
  return (
    <div className="card px-4 py-3 flex items-center gap-3">
      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
      <div className="flex-1 min-w-0">
        <p className="microlabel">{catLabel(cat.name)}</p>
        <p className="font-mono text-lg tabular-nums mt-1 leading-none" style={{ color }}>{formatNumber(cat.count)}</p>
        <div className="flex items-center gap-2 mt-2">
          <div className="flex-1 bg-overlay h-1">
            <div className="h-1" style={{ width: `${pct}%`, backgroundColor: color, opacity: 0.6 }} />
          </div>
          <span className="text-xs text-ink-faint font-mono tabular-nums">{pct.toFixed(1)}%</span>
        </div>
      </div>
      <div className="text-right shrink-0">
        <p className="font-mono text-lg text-ink-dim tabular-nums leading-none">{cat.commands}</p>
        <p className="text-xs text-ink-faint mt-1">cmds</p>
      </div>
    </div>
  )
}

type SortKey = 'count' | 'sessionCount' | 'baseCmd'

function PatternsTable({ patterns, maxCount }: { patterns: ShellCommandPattern[]; maxCount: number }) {
  const [sort, setSort] = useState<SortKey>('count')
  const [filterCat, setFilterCat] = useState<string>('all')
  const [filterTool, setFilterTool] = useState<string>('all')
  const [search, setSearch] = useState('')

  const categories = Array.from(new Set(patterns.map(p => p.category))).sort()
  const tools = Array.from(new Set(patterns.map(p => p.toolName))).sort()

  const filtered = patterns
    .filter(p => filterCat === 'all' || p.category === filterCat)
    .filter(p => filterTool === 'all' || p.toolName === filterTool)
    .filter(p => {
      if (!search) return true
      const q = search.toLowerCase()
      return p.baseCmd.toLowerCase().includes(q) || (p.subCmd ?? '').toLowerCase().includes(q) || p.exampleArgs.toLowerCase().includes(q)
    })
    .sort((a, b) => sort === 'count' ? b.count - a.count : sort === 'sessionCount' ? b.sessionCount - a.sessionCount : a.baseCmd.localeCompare(b.baseCmd))

  function SortBtn({ k, label }: { k: SortKey; label: string }) {
    return (
      <button onClick={() => setSort(k)} className={`px-3 py-1 font-mono text-[11px] uppercase tracking-[0.1em] transition-colors ${sort === k ? 'bg-overlay text-codex' : 'text-ink-faint hover:text-ink-dim hover:bg-overlay/50'}`}>
        {label}
      </button>
    )
  }

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-col gap-2 px-4 py-3 border-b border-line">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 min-w-48 max-w-xs">
            <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-ink-faint" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input type="text" placeholder="Filter commands…" value={search} onChange={e => setSearch(e.target.value)}
              className="w-full pl-8 bg-card border border-line rounded-sm px-3 py-1.5 text-sm text-ink placeholder:text-ink-faint focus:outline-hidden focus:border-line-strong" />
          </div>
          <div className="flex items-center ml-auto border border-line rounded-sm overflow-hidden divide-x divide-line">
            <SortBtn k="count" label="By calls" />
            <SortBtn k="sessionCount" label="By sessions" />
            <SortBtn k="baseCmd" label="A–Z" />
          </div>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="microlabel mr-1">Source:</span>
          <button onClick={() => setFilterTool('all')} className={`px-2.5 py-0.5 rounded-sm text-xs transition-colors ${filterTool === 'all' ? 'bg-overlay text-ink' : 'text-ink-faint hover:text-ink-dim'}`}>All</button>
          {tools.map(t => (
            <button key={t} onClick={() => setFilterTool(t)}
              className={`px-2.5 py-0.5 rounded-sm text-xs font-mono transition-colors ${filterTool === t ? '' : 'text-ink-faint hover:text-ink-dim'}`}
              style={filterTool === t ? { backgroundColor: `${toolColor(t)}30`, color: toolColor(t) } : {}}>
              {toolLabel(t)}
            </button>
          ))}
          <span className="text-ink-faint mx-1">|</span>
          <span className="microlabel mr-1">Category:</span>
          <button onClick={() => setFilterCat('all')} className={`px-2.5 py-0.5 rounded-sm text-xs transition-colors ${filterCat === 'all' ? 'bg-overlay text-ink' : 'text-ink-faint hover:text-ink-dim'}`}>All</button>
          {categories.map(c => (
            <button key={c} onClick={() => setFilterCat(c)}
              className={`px-2.5 py-0.5 rounded-sm text-xs transition-colors ${filterCat === c ? 'bg-overlay text-ink' : 'text-ink-faint hover:text-ink-dim'}`}>
              {catLabel(c)}
            </button>
          ))}
        </div>
      </div>

      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-line bg-raised">
            {['Command', 'Source', 'Category', 'Calls', 'Sessions', 'Example args'].map(h => (
              <th key={h} className={`py-3 px-4 microlabel font-normal ${['Calls', 'Sessions'].includes(h) ? 'text-right' : 'text-left'}`}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {filtered.length === 0 ? (
            <tr><td colSpan={6} className="py-10 text-center">
              <p className="microlabel">No commands match your filter</p>
              <p className="text-sm text-ink-dim mt-2">Adjust the search or filters above</p>
            </td></tr>
          ) : filtered.map((p, i) => {
            const pct = maxCount > 0 ? (p.count / maxCount) * 100 : 0
            const color = catColor(p.category)
            return (
              <tr key={`${p.toolName}:${p.baseCmd}:${p.subCmd ?? ''}:${i}`} className="hover:bg-overlay/60 transition-colors">
                <td className="py-3 px-4">
                  <span className="font-mono text-sm text-ink">{p.baseCmd}</span>
                  {p.subCmd && <span className="font-mono text-sm text-ink-dim ml-1">{p.subCmd}</span>}
                </td>
                <td className="py-3 px-4"><ToolBadge name={p.toolName} /></td>
                <td className="py-3 px-4"><CategoryBadge name={p.category} /></td>
                <td className="py-3 px-4">
                  <div className="flex items-center justify-end gap-2">
                    <div className="w-20 bg-overlay h-1.5"><div className="h-1.5" style={{ width: `${pct}%`, backgroundColor: color, opacity: 0.75 }} /></div>
                    <span className="text-sm font-mono tabular-nums text-ink-dim w-10 text-right">{formatNumber(p.count)}</span>
                  </div>
                </td>
                <td className="py-3 px-4 text-sm font-mono tabular-nums text-ink-faint text-right">{p.sessionCount}</td>
                <td className="py-3 px-4 max-w-xs">
                  {p.exampleArgs ? <span className="font-mono text-xs text-ink-faint truncate block" title={p.exampleArgs}>{p.exampleArgs}</span> : <span className="text-ink-faint text-xs italic">—</span>}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <div className="px-4 py-2.5 border-t border-line text-xs text-ink-faint font-mono tabular-nums">
        {filtered.length} pattern{filtered.length !== 1 ? 's' : ''}
        {filterCat !== 'all' || filterTool !== 'all' || search ? ` (filtered from ${patterns.length})` : ''}
      </div>
    </div>
  )
}

export default function CodexCommandsPage() {
  const { codex, loadCodexCommands } = useData()
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!codex.data?.commands) {
      setLoading(true)
      loadCodexCommands().finally(() => setLoading(false))
    }
  }, [codex.data?.commands, loadCodexCommands])

  if (loading || !codex.data?.commands) {
    return (
      <div className="p-8 flex items-center justify-center min-h-64">
        <div className="text-center">
          <div className="inline-block w-5 h-5 border border-codex border-t-transparent rounded-full animate-spin" />
          <p className="microlabel mt-4">Analyzing shell commands…</p>
        </div>
      </div>
    )
  }

  const data = codex.data.commands
  const maxCount = data.patterns[0]?.count ?? 1
  const topCategory = data.categories[0]
  const topCommand = data.patterns[0]

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="font-display text-3xl text-ink">Shell Commands</h1>
        <p className="text-sm text-ink-dim mt-1">exec_command · shell · shell_command usage across all sessions</p>
      </div>

      <div className="grid grid-cols-4 gap-4 mb-6">
        {[
          {
            label: 'Total calls',
            value: formatNumber(data.totalCommands),
            sub: data.toolBreakdown.map(t => `${formatNumber(t.count)} ${t.tool}`).join(' · '),
          },
          {
            label: 'Unique commands',
            value: data.uniqueBaseCommands,
            sub: `${data.patterns.length} distinct patterns`,
          },
          {
            label: 'Top command',
            value: topCommand ? topCommand.baseCmd + (topCommand.subCmd ? ` ${topCommand.subCmd}` : '') : '—',
            sub: topCommand ? `${formatNumber(topCommand.count)} calls via ${topCommand.toolName}` : '',
          },
          {
            label: 'Top category',
            value: topCategory ? catLabel(topCategory.name) : '—',
            sub: topCategory ? `${formatNumber(topCategory.count)} calls · ${topCategory.commands} cmds` : '',
            color: topCategory ? catColor(topCategory.name) : undefined,
          },
        ].map(s => (
          <div key={s.label} className="card p-5">
            <p className="microlabel">{s.label}</p>
            <p className="mt-3 font-mono text-2xl tabular-nums leading-none truncate"
              style={('color' in s && s.color) ? { color: s.color } : undefined}>
              <span className={('color' in s && s.color) ? '' : 'text-ink'}>{s.value}</span>
            </p>
            {s.sub && <p className="mt-2.5 text-xs text-ink-faint font-mono leading-relaxed">{s.sub}</p>}
          </div>
        ))}
      </div>

      <div className="card mb-4">
        <div className="px-5 py-3.5 border-b border-line">
          <h2 className="microlabel">Tool source breakdown</h2>
          <p className="text-xs text-ink-faint mt-1">exec_command and shell are distinct invocation mechanisms with different semantics</p>
        </div>
        <div className="p-5">
          <ToolBreakdownBar toolBreakdown={data.toolBreakdown} total={data.totalCommands} />
        </div>
      </div>

      <div className="card mb-6">
        <div className="px-5 py-3.5 border-b border-line">
          <h2 className="microlabel">Category breakdown</h2>
        </div>
        <div className="p-5">
          <CategoryBreakdownBar categories={data.categories} total={data.totalCommands} />
        </div>
      </div>

      <div className="grid grid-cols-4 gap-3 mb-6">
        {data.categories.map(cat => <CategoryCard key={cat.name} cat={cat} total={data.totalCommands} />)}
      </div>

      <PatternsTable patterns={data.patterns} maxCount={maxCount} />
    </div>
  )
}
