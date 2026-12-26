'use client'

import { useState, useEffect } from 'react'
import { useData } from '@/contexts/DataContext'
import type { ShellCommandsData, ShellCommandCategory, ShellCommandPattern } from '@/lib/types'
import { formatNumber } from '@/lib/utils'
import { chart } from '@/lib/theme'

const CATEGORY_META: Record<string, { label: string; color: string }> = {
  'file-read':      { label: 'File Read',      color: chart.series[3] },
  'search':         { label: 'Search',         color: chart.series[2] },
  'git':            { label: 'Git',            color: chart.series[0] },
  'package':        { label: 'Package Mgmt',   color: chart.series[4] },
  'script':         { label: 'Script / REPL',  color: chart.series[1] },
  'build':          { label: 'Build / Test',   color: chart.series[5] },
  'text-transform': { label: 'Text Transform', color: chart.series[2] },
  'other':          { label: 'Other',          color: chart.axis },
}
function catColor(name: string) { return CATEGORY_META[name]?.color ?? chart.axis }
function catLabel(name: string) { return CATEGORY_META[name]?.label ?? name }

function CategoryBadge({ name }: { name: string }) {
  const color = catColor(name)
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] px-1.5 py-0.5 rounded-sm border bg-overlay text-ink-dim border-line">
      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
      {catLabel(name)}
    </span>
  )
}

function ToolBadge({ name }: { name: string }) {
  return <span className="inline-flex items-center font-mono text-[11px] px-1.5 py-0.5 rounded-sm border bg-claude/10 text-claude border-claude/25">{name}</span>
}

function CategoryCard({ cat, total }: { cat: ShellCommandCategory; total: number }) {
  const pct = total > 0 ? (cat.count / total) * 100 : 0
  const color = catColor(cat.name)
  return (
    <div className="card px-4 py-3 flex items-center gap-3">
      <div className="flex-1 min-w-0">
        <p className="microlabel">{catLabel(cat.name)}</p>
        <p className="mt-1.5 font-mono text-lg text-ink tabular-nums">{formatNumber(cat.count)}</p>
        <div className="flex items-center gap-2 mt-1.5">
          <div className="flex-1 bg-overlay h-1"><div className="h-1" style={{ width: `${pct}%`, backgroundColor: color, opacity: 0.6 }} /></div>
          <span className="text-xs text-ink-faint font-mono tabular-nums">{pct.toFixed(1)}%</span>
        </div>
      </div>
      <div className="text-right shrink-0">
        <p className="font-mono text-lg text-ink-dim tabular-nums">{cat.commands}</p>
        <p className="text-xs text-ink-faint">cmds</p>
      </div>
    </div>
  )
}

type SortKey = 'count' | 'sessionCount' | 'baseCmd'

function PatternsTable({ patterns, maxCount }: { patterns: ShellCommandPattern[]; maxCount: number }) {
  const [sort, setSort] = useState<SortKey>('count')
  const [filterCat, setFilterCat] = useState('all')
  const [search, setSearch] = useState('')
  const categories = Array.from(new Set(patterns.map(p => p.category))).sort()

  const filtered = patterns
    .filter(p => filterCat === 'all' || p.category === filterCat)
    .filter(p => {
      if (!search) return true
      const q = search.toLowerCase()
      return p.baseCmd.toLowerCase().includes(q) || (p.subCmd ?? '').toLowerCase().includes(q) || p.exampleArgs.toLowerCase().includes(q)
    })
    .sort((a, b) => sort === 'count' ? b.count - a.count : sort === 'sessionCount' ? b.sessionCount - a.sessionCount : a.baseCmd.localeCompare(b.baseCmd))

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center gap-3 px-4 py-3 border-b border-line flex-wrap">
        <div className="relative flex-1 min-w-48 max-w-xs">
          <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-ink-faint" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
          <input type="text" placeholder="Filter commands…" value={search} onChange={e => setSearch(e.target.value)} className="w-full pl-8 pr-3 py-1.5 bg-card border border-line rounded-sm text-xs text-ink placeholder:text-ink-faint focus:outline-hidden focus:border-line-strong" />
        </div>
        <div className="flex gap-1 flex-wrap">
          <button onClick={() => setFilterCat('all')} className={`px-2.5 py-1 rounded-sm font-mono text-[11px] transition-colors ${filterCat === 'all' ? 'bg-overlay text-claude' : 'text-ink-faint hover:text-ink-dim'}`}>All</button>
          {categories.map(c => <button key={c} onClick={() => setFilterCat(c)} className={`px-2.5 py-1 rounded-sm font-mono text-[11px] transition-colors ${filterCat === c ? 'bg-overlay text-claude' : 'text-ink-faint hover:text-ink-dim'}`}>{catLabel(c)}</button>)}
        </div>
        <div className="flex ml-auto border border-line rounded-sm overflow-hidden">
          {(['count', 'sessionCount', 'baseCmd'] as SortKey[]).map((k, i) => (
            <button key={k} onClick={() => setSort(k)} className={`px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.1em] transition-colors ${i > 0 ? 'border-l border-line' : ''} ${sort === k ? 'bg-overlay text-claude' : 'text-ink-faint hover:text-ink-dim hover:bg-overlay/50'}`}>
              {k === 'count' ? 'By calls' : k === 'sessionCount' ? 'By sessions' : 'A–Z'}
            </button>
          ))}
        </div>
      </div>
      <table className="w-full text-sm">
        <thead><tr className="bg-raised border-b border-line">{['Command', 'Tool', 'Category', 'Calls', 'Sessions', 'Example args'].map(h => <th key={h} className={`py-3 px-4 microlabel ${['Calls', 'Sessions'].includes(h) ? 'text-right' : 'text-left'}`}>{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-line">
          {filtered.length === 0 ? (
            <tr><td colSpan={6} className="py-10 text-center"><span className="microlabel">No commands match your filter</span></td></tr>
          ) : filtered.map((p, i) => {
            const pct = maxCount > 0 ? (p.count / maxCount) * 100 : 0
            const color = catColor(p.category)
            return (
              <tr key={`${p.toolName}:${p.baseCmd}:${p.subCmd ?? ''}:${i}`} className="hover:bg-overlay/60 transition-colors">
                <td className="py-3 px-4"><span className="font-mono text-sm text-ink">{p.baseCmd}</span>{p.subCmd && <span className="font-mono text-sm text-ink-dim ml-1">{p.subCmd}</span>}</td>
                <td className="py-3 px-4"><ToolBadge name={p.toolName} /></td>
                <td className="py-3 px-4"><CategoryBadge name={p.category} /></td>
                <td className="py-3 px-4"><div className="flex items-center justify-end gap-2"><div className="w-20 bg-overlay h-1"><div className="h-1" style={{ width: `${pct}%`, backgroundColor: color, opacity: 0.75 }} /></div><span className="text-sm font-mono tabular-nums text-ink-dim w-10 text-right">{formatNumber(p.count)}</span></div></td>
                <td className="py-3 px-4 text-sm font-mono tabular-nums text-ink-faint text-right">{p.sessionCount}</td>
                <td className="py-3 px-4 max-w-xs">{p.exampleArgs ? <span className="font-mono text-xs text-ink-faint truncate block" title={p.exampleArgs}>{p.exampleArgs}</span> : <span className="text-ink-faint text-xs italic">—</span>}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <div className="px-4 py-2.5 border-t border-line text-xs text-ink-faint font-mono tabular-nums">
        {filtered.length} pattern{filtered.length !== 1 ? 's' : ''}{filterCat !== 'all' || search ? ` (filtered from ${patterns.length})` : ''}
      </div>
    </div>
  )
}

export default function ClaudeCommandsPage() {
  const { claudeView, loadClaudeCommands } = useData()
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!claudeView?.commands) {
      setLoading(true)
      loadClaudeCommands().finally(() => setLoading(false))
    }
  }, [claudeView?.commands, loadClaudeCommands])

  if (loading || !claudeView?.commands) {
    return (
      <div className="p-8 flex items-center justify-center min-h-64">
        <div className="text-center">
          <div className="inline-block w-5 h-5 border border-claude border-t-transparent rounded-full animate-spin" />
          <p className="microlabel mt-4">Analyzing Bash commands…</p>
        </div>
      </div>
    )
  }

  const data: ShellCommandsData = claudeView.commands
  const maxCount = data.patterns[0]?.count ?? 1
  const topCategory = data.categories[0]
  const topCommand = data.patterns[0]
  const bashTotal = data.toolBreakdown.find(t => t.tool === 'Bash')?.count ?? data.totalCommands

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="font-display text-3xl text-ink">Bash Commands</h1>
        <p className="text-sm text-ink-dim mt-1">Bash tool usage patterns across all Claude Code sessions</p>
      </div>
      <div className="grid grid-cols-4 gap-4 mb-6">
        {[
          { label: 'Total calls', value: formatNumber(bashTotal), sub: 'Bash tool invocations' },
          { label: 'Unique commands', value: data.uniqueBaseCommands, sub: `${data.patterns.length} distinct patterns` },
          { label: 'Top command', value: topCommand ? topCommand.baseCmd + (topCommand.subCmd ? ` ${topCommand.subCmd}` : '') : '—', sub: topCommand ? `${formatNumber(topCommand.count)} calls` : '' },
          { label: 'Top category', value: topCategory ? catLabel(topCategory.name) : '—', sub: topCategory ? `${formatNumber(topCategory.count)} calls · ${topCategory.commands} cmds` : '' },
        ].map(s => (
          <div key={s.label} className="card p-5">
            <p className="microlabel">{s.label}</p>
            <p className="mt-3 font-mono text-2xl text-ink tabular-nums leading-none truncate">{s.value}</p>
            {s.sub && <p className="mt-2.5 text-xs text-ink-faint font-mono tabular-nums">{s.sub}</p>}
          </div>
        ))}
      </div>
      {data.categories.length > 0 && (
        <>
          <div className="card mb-6">
            <div className="px-5 py-3.5 border-b border-line">
              <h2 className="microlabel">Category breakdown</h2>
            </div>
            <div className="p-5">
              <div className="flex h-2 overflow-hidden gap-px">{data.categories.map(cat => { const pct = data.totalCommands > 0 ? (cat.count / data.totalCommands) * 100 : 0; if (pct < 0.5) return null; return <div key={cat.name} style={{ width: `${pct}%`, backgroundColor: catColor(cat.name), opacity: 0.8 }} title={`${catLabel(cat.name)}: ${cat.count.toLocaleString()} calls`} /> })}</div>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-3">{data.categories.map(cat => { const pct = data.totalCommands > 0 ? (cat.count / data.totalCommands) * 100 : 0; return <div key={cat.name} className="flex items-center gap-1.5 text-xs"><span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: catColor(cat.name) }} /><span className="text-ink-dim">{catLabel(cat.name)}</span><span className="font-mono tabular-nums text-ink-faint">{pct.toFixed(1)}%</span></div> })}</div>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-3 mb-6">{data.categories.map(cat => <CategoryCard key={cat.name} cat={cat} total={data.totalCommands} />)}</div>
        </>
      )}
      <PatternsTable patterns={data.patterns} maxCount={maxCount} />
    </div>
  )
}
