'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Command } from 'cmdk'
import { useData } from '@/contexts/DataContext'
import { projectDisplayName } from '@/lib/utils'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  agent: 'claude' | 'codex'
}

const NAV = [
  { href: '', label: 'Dashboard' },
  { href: '/sessions', label: 'Sessions' },
  { href: '/projects', label: 'Projects' },
  { href: '/tools', label: 'Tools' },
  { href: '/analytics', label: 'Analytics' },
  { href: '/commands', label: 'Commands' },
]

// Pages for both agents, so the palette can jump anywhere regardless of context.
const PAGES = (['claude', 'codex'] as const).flatMap(a =>
  NAV.map(n => ({
    href: `/${a}${n.href}`,
    label: `${a === 'claude' ? 'Claude' : 'Codex'} · ${n.label}`,
  })),
)

export default function CommandPalette({ open, onOpenChange, agent }: Props) {
  const router = useRouter()
  const { claudeView, codex } = useData()
  const [query, setQuery] = useState('')
  useEffect(() => { if (!open) setQuery('') }, [open])

  // Jump-to-session list for the active agent (data is already in memory).
  const all = useMemo(() => {
    if (agent === 'codex') {
      return (codex.data?.sessions ?? []).map(s => ({
        id: s.id,
        title: s.firstUserMessage || s.title || 'empty session',
        subtitle: s.projectName,
        href: `/codex/sessions/${s.id}`,
      }))
    }
    return (claudeView?.sessions ?? []).flatMap(s => [s, ...(s.subagents ?? [])]).map(s => ({
      id: s.id,
      title: s.firstUserMessage || s.title || 'empty session',
      subtitle: `${s.isSubagent ? 'subagent · ' : ''}${projectDisplayName(s.projectPath)}`,
      href: `/claude/sessions/${s.id}`,
    }))
  }, [agent, claudeView?.sessions, codex.data?.sessions])

  // The 50 most recent matches; subagents only once you search for something
  const sessions = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    return all.filter(s => {
      if (!words.length) return !s.subtitle.startsWith('subagent · ')
      const text = `${s.title} ${s.subtitle} ${s.id}`.toLowerCase()
      return words.every(w => text.includes(w))
    }).slice(0, 50)
  }, [all, query])

  if (!open) return null

  const go = (href: string) => {
    onOpenChange(false)
    router.push(href)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-canvas/80 p-4 pt-[15vh]"
      onClick={() => onOpenChange(false)}
    >
      <Command
        label="Command palette"
        className="card w-full max-w-xl overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        <Command.Input
          autoFocus
          value={query}
          onValueChange={setQuery}
          placeholder="Search pages and sessions…"
          className="w-full bg-transparent border-b border-line px-4 py-3 text-sm text-ink placeholder:text-ink-faint focus:outline-hidden"
        />
        <Command.List className="max-h-80 overflow-y-auto p-2">
          <Command.Empty className="px-3 py-6 text-center text-sm text-ink-faint">
            No results.
          </Command.Empty>

          <Command.Group heading="Pages">
            {PAGES.map(p => (
              <Command.Item key={p.href} value={p.label} onSelect={() => go(p.href)}>
                {p.label}
              </Command.Item>
            ))}
          </Command.Group>

          {sessions.length > 0 && (
            <Command.Group heading="Jump to session">
              {sessions.map(s => (
                <Command.Item
                  key={s.id}
                  value={`${s.title} ${s.subtitle} ${s.id}`}
                  onSelect={() => go(s.href)}
                >
                  <span className="truncate">{s.title}</span>
                  <span className="ml-auto pl-3 shrink-0 font-mono text-[11px] text-ink-faint truncate max-w-[40%]">
                    {s.subtitle}
                  </span>
                </Command.Item>
              ))}
            </Command.Group>
          )}
        </Command.List>
      </Command>
    </div>
  )
}
