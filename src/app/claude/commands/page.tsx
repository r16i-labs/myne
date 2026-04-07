'use client'

import { useState, useEffect } from 'react'
import type { ShellCommandsData, ShellCommandCategory, ShellCommandPattern } from '@/lib/types'
import { formatNumber } from '@/lib/utils'

// ── Category metadata ────────────────────────────────────────────────────────

const CATEGORY_META: Record<string, { label: string; color: string; icon: string }> = {
  'file-read':      { label: 'File Read',     color: '#3b82f6', icon: '📄' },
  'search':         { label: 'Search',         color: '#06b6d4', icon: '🔍' },
  'git':            { label: 'Git',            color: '#f59e0b', icon: '🌿' },
  'package':        { label: 'Package Mgmt',   color: '#8b5cf6', icon: '📦' },
  'script':         { label: 'Script / REPL',  color: '#10b981', icon: '🐍' },
  'build':          { label: 'Build / Test',   color: '#ec4899', icon: '🔨' },
  'text-transform': { label: 'Text Transform', color: '#f97316', icon: '✂️'  },
  'other':          { label: 'Other',          color: '#64748b', icon: '⚙️'  },
}

function catColor(name: string) { return CATEGORY_META[name]?.color ?? '#64748b' }
function catLabel(name: string) { return CATEGORY_META[name]?.label ?? name }
function catIcon(name: string)  { return CATEGORY_META[name]?.icon  ?? '⚙️'   }

// ── Badges ────────────────────────────────────────────────────────────────────

function CategoryBadge({ name }: { name: string }) {
  const color = catColor(name)
  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium"
      style={{ backgroundColor: `${color}18`, color, border: `1px solid ${color}30` }}
    >
      {catIcon(name)} {catLabel(name)}
    </span>
  )
}

// Claude only has one shell tool, but we keep the badge for consistency
function ToolBadge({ name }: { name: string }) {
  return (
    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-mono font-medium bg-blue-500/10 text-blue-400 border border-blue-500/20">
      {name}
    </span>
  )
}

// ── Category breakdown bar ────────────────────────────────────────────────────

function CategoryBreakdownBar({ categories, total }: { categories: ShellCommandCategory[]; total: number }) {
  return (
    <div>
      <div className="flex h-3 rounded-full overflow-hidden gap-px">
        {categories.map(cat => {
          const pct = total > 0 ? (cat.count / total) * 100 : 0
          if (pct < 0.5) return null
          return (
            <div
              key={cat.name}
              style={{ width: `${pct}%`, backgroundColor: catColor(cat.name) }}
              title={`${catLabel(cat.name)}: ${cat.count.toLocaleString()} calls (${pct.toFixed(1)}%)`}
            />
          )
        })}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-3">
        {categories.map(cat => {
          const pct = total > 0 ? (cat.count / total) * 100 : 0
          return (
            <div key={cat.name} className="flex items-center gap-1.5 text-xs text-slate-500">
              <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: catColor(cat.name) }} />
              <span className="text-slate-400">{catLabel(cat.name)}</span>
              <span className="tabular-nums text-slate-600">{pct.toFixed(1)}%</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ── Category cards ─────────────────────────────────────────────────────────────

function CategoryCard({ cat, total }: { cat: ShellCommandCategory; total: number }) {
  const pct = total > 0 ? (cat.count / total) * 100 : 0
  const color = catColor(cat.name)
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 flex items-center gap-3">
      <div
        className="w-9 h-9 rounded-lg flex items-center justify-center text-lg flex-shrink-0"
        style={{ backgroundColor: `${color}18`, border: `1px solid ${color}30` }}
      >
        {catIcon(cat.name)}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-slate-500 leading-none">{catLabel(cat.name)}</p>
        <p className="text-lg font-bold tabular-nums mt-0.5" style={{ color }}>
          {formatNumber(cat.count)}
        </p>
        <div className="flex items-center gap-2 mt-1">
          <div className="flex-1 bg-slate-800 rounded-full h-1">
            <div className="h-1 rounded-full" style={{ width: `${pct}%`, backgroundColor: color, opacity: 0.6 }} />
          </div>
          <span className="text-xs text-slate-600 tabular-nums">{pct.toFixed(1)}%</span>
        </div>
      </div>
      <div className="text-right flex-shrink-0">
        <p className="text-lg font-bold text-slate-400 tabular-nums">{cat.commands}</p>
        <p className="text-xs text-slate-600">cmds</p>
      </div>
    </div>
  )
}

// ── Patterns table ─────────────────────────────────────────────────────────────

type SortKey = 'count' | 'sessionCount' | 'baseCmd'

function PatternsTable({ patterns, maxCount }: { patterns: ShellCommandPattern[]; maxCount: number }) {
  const [sort, setSort] = useState<SortKey>('count')
  const [filterCat, setFilterCat] = useState<string>('all')
  const [search, setSearch] = useState('')

  const categories = Array.from(new Set(patterns.map(p => p.category))).sort()

  const filtered = patterns
    .filter(p => filterCat === 'all' || p.category === filterCat)
    .filter(p => {
      if (!search) return true
      const q = search.toLowerCase()
      return (
        p.baseCmd.toLowerCase().includes(q) ||
        (p.subCmd ?? '').toLowerCase().includes(q) ||
        p.exampleArgs.toLowerCase().includes(q)
      )
    })
    .sort((a, b) => {
      if (sort === 'count') return b.count - a.count
      if (sort === 'sessionCount') return b.sessionCount - a.sessionCount
      return a.baseCmd.localeCompare(b.baseCmd)
    })

  function SortBtn({ k, label }: { k: SortKey; label: string }) {
    return (
      <button
        onClick={() => setSort(k)}
        className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${
          sort === k ? 'bg-slate-700 text-slate-100' : 'text-slate-500 hover:text-slate-300'
        }`}
      >
        {label}
      </button>
    )
  }

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
      <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-800 flex-wrap">
        {/* Search */}
        <div className="relative flex-1 min-w-48 max-w-xs">
          <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="Filter commands…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs text-slate-200 placeholder-slate-600 focus:outline-none focus:border-blue-500"
          />
        </div>
        {/* Category filter */}
        <div className="flex gap-1 flex-wrap">
          <button
            onClick={() => setFilterCat('all')}
            className={`px-2.5 py-1 rounded text-xs transition-colors ${
              filterCat === 'all' ? 'bg-slate-700 text-slate-100' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            All
          </button>
          {categories.map(c => (
            <button
              key={c}
              onClick={() => setFilterCat(c)}
              className={`px-2.5 py-1 rounded text-xs transition-colors flex items-center gap-1 ${
                filterCat === c ? 'bg-slate-700 text-slate-100' : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              {catIcon(c)} {catLabel(c)}
            </button>
          ))}
        </div>
        {/* Sort */}
        <div className="flex gap-0.5 ml-auto bg-slate-800 rounded-lg p-0.5">
          <SortBtn k="count" label="By calls" />
          <SortBtn k="sessionCount" label="By sessions" />
          <SortBtn k="baseCmd" label="A–Z" />
        </div>
      </div>

      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-800">
            {['Command', 'Tool', 'Category', 'Calls', 'Sessions', 'Example args'].map(h => (
              <th
                key={h}
                className={`py-3 px-4 text-xs font-medium text-slate-500 uppercase tracking-wider ${
                  ['Calls', 'Sessions'].includes(h) ? 'text-right' : 'text-left'
                }`}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800/50">
          {filtered.length === 0 ? (
            <tr>
              <td colSpan={6} className="py-10 text-center text-sm text-slate-600">
                No commands match your filter
              </td>
            </tr>
          ) : (
            filtered.map((p, i) => {
              const pct = maxCount > 0 ? (p.count / maxCount) * 100 : 0
              const color = catColor(p.category)
              return (
                <tr key={`${p.toolName}:${p.baseCmd}:${p.subCmd ?? ''}:${i}`} className="hover:bg-slate-800/30 transition-colors">
                  <td className="py-3 px-4">
                    <span className="font-mono text-sm font-semibold text-slate-200">{p.baseCmd}</span>
                    {p.subCmd && <span className="font-mono text-sm text-slate-400 ml-1">{p.subCmd}</span>}
                  </td>
                  <td className="py-3 px-4">
                    <ToolBadge name={p.toolName} />
                  </td>
                  <td className="py-3 px-4">
                    <CategoryBadge name={p.category} />
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-2">
                      <div className="w-20 bg-slate-800 rounded-full h-1.5">
                        <div className="h-1.5 rounded-full" style={{ width: `${pct}%`, backgroundColor: color, opacity: 0.75 }} />
                      </div>
                      <span className="text-sm tabular-nums text-slate-300 w-10 text-right">{formatNumber(p.count)}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-sm tabular-nums text-slate-500 text-right">{p.sessionCount}</td>
                  <td className="py-3 px-4 max-w-xs">
                    {p.exampleArgs ? (
                      <span className="font-mono text-xs text-slate-600 truncate block" title={p.exampleArgs}>{p.exampleArgs}</span>
                    ) : (
                      <span className="text-slate-700 text-xs italic">—</span>
                    )}
                  </td>
                </tr>
              )
            })
          )}
        </tbody>
      </table>
      <div className="px-4 py-2.5 border-t border-slate-800 text-xs text-slate-600">
        {filtered.length} pattern{filtered.length !== 1 ? 's' : ''}
        {filterCat !== 'all' || search ? ` (filtered from ${patterns.length})` : ''}
      </div>
    </div>
  )
}

// ── Page ───────────────────────────────────────────────────────────────────────

export default function ClaudeCommandsPage() {
  const [data, setData] = useState<ShellCommandsData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/claude/commands')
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
          <p className="text-sm text-slate-500 mt-3">Analyzing Bash commands…</p>
        </div>
      </div>
    )
  }

  if (!data) return null

  const maxCount = data.patterns[0]?.count ?? 1
  const topCategory = data.categories[0]
  const topCommand = data.patterns[0]
  const bashTotal = data.toolBreakdown.find(t => t.tool === 'Bash')?.count ?? data.totalCommands

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-xl font-semibold text-slate-100">Bash Commands</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Bash tool usage patterns across all Claude Code sessions
        </p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        {[
          {
            label: 'Total calls',
            value: formatNumber(bashTotal),
            sub: 'Bash tool invocations',
          },
          {
            label: 'Unique commands',
            value: data.uniqueBaseCommands,
            sub: `${data.patterns.length} distinct patterns`,
          },
          {
            label: 'Top command',
            value: topCommand ? topCommand.baseCmd + (topCommand.subCmd ? ` ${topCommand.subCmd}` : '') : '—',
            sub: topCommand ? `${formatNumber(topCommand.count)} calls` : '',
          },
          {
            label: 'Top category',
            value: topCategory ? catLabel(topCategory.name) : '—',
            sub: topCategory ? `${formatNumber(topCategory.count)} calls · ${topCategory.commands} cmds` : '',
            color: topCategory ? catColor(topCategory.name) : undefined,
          },
        ].map(s => (
          <div key={s.label} className="bg-slate-900 border border-slate-800 rounded-xl px-5 py-4">
            <p className="text-xs text-slate-600 uppercase tracking-wider mb-2">{s.label}</p>
            <p
              className="text-2xl font-bold tabular-nums truncate font-mono"
              style={{ color: s.color ?? '#f1f5f9' }}
            >
              {s.value}
            </p>
            {s.sub && <p className="text-xs text-slate-600 mt-1">{s.sub}</p>}
          </div>
        ))}
      </div>

      {/* Category breakdown */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 mb-6">
        <h2 className="text-sm font-medium text-slate-300 mb-3">Category breakdown</h2>
        <CategoryBreakdownBar categories={data.categories} total={data.totalCommands} />
      </div>

      {/* Category cards grid */}
      <div className="grid grid-cols-4 gap-3 mb-6">
        {data.categories.map(cat => (
          <CategoryCard key={cat.name} cat={cat} total={data.totalCommands} />
        ))}
      </div>

      {/* Patterns table */}
      <PatternsTable patterns={data.patterns} maxCount={maxCount} />
    </div>
  )
}
