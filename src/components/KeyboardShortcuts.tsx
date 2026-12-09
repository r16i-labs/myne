'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import CommandPalette from './CommandPalette'
import ShortcutsHelp from './ShortcutsHelp'

// g-chord second key → section under the active agent's base path.
const SECTIONS: Record<string, string> = {
  d: '',
  s: '/sessions',
  p: '/projects',
  t: '/tools',
  a: '/analytics',
  c: '/commands',
}

// Top-level sections that exist in both agents — safe to carry across on switch.
// (Deep params like a session id are dropped; they don't exist in the other agent.)
const SECTION_SEGMENTS = new Set(['sessions', 'projects', 'tools', 'analytics', 'commands'])

function isTypingTarget(el: EventTarget | null): boolean {
  const n = el as HTMLElement | null
  if (!n) return false
  return n.tagName === 'INPUT' || n.tagName === 'TEXTAREA' || n.tagName === 'SELECT' || n.isContentEditable
}

/**
 * App-wide keyboard shortcuts. Mounted once in the root layout.
 *  - Cmd/Ctrl+K   command palette
 *  - Cmd/Ctrl+1/2 switch agent (keeps the section)
 *  - g then d/s/p/t/a/c  go to a section
 *  - /            focus the page's search input
 *  - ?            shortcuts cheatsheet
 */
export default function KeyboardShortcuts() {
  const pathname = usePathname()
  const router = useRouter()
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)

  const agent: 'claude' | 'codex' = pathname.startsWith('/codex') ? 'codex' : 'claude'
  const base = `/${agent}`

  const pendingG = useRef(false)
  const gTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey

      // Command palette — works even inside inputs.
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen(o => !o)
        return
      }

      // Agent switch — carry the current section across.
      if (mod && (e.key === '1' || e.key === '2')) {
        e.preventDefault()
        const target = e.key === '1' ? 'claude' : 'codex'
        const seg = pathname.split('/')[2]
        const section = SECTION_SEGMENTS.has(seg) ? `/${seg}` : ''
        router.push(`/${target}${section}`)
        return
      }

      if (e.key === 'Escape') {
        if (paletteOpen) setPaletteOpen(false)
        if (helpOpen) setHelpOpen(false)
        return
      }

      // Single-key shortcuts below: never while typing or with a modifier held.
      if (isTypingTarget(e.target) || mod || e.altKey) return

      // Resolve a pending `g` chord: this keypress is the destination.
      if (pendingG.current) {
        pendingG.current = false
        if (gTimer.current) clearTimeout(gTimer.current)
        const dest = SECTIONS[e.key]
        if (dest !== undefined) {
          e.preventDefault()
          router.push(`${base}${dest}`)
        }
        return
      }

      if (e.key === 'g') {
        pendingG.current = true
        gTimer.current = setTimeout(() => { pendingG.current = false }, 1000)
        return
      }

      if (e.key === '/') {
        const el = document.querySelector<HTMLElement>('[data-search-input]')
        if (el) {
          e.preventDefault()
          el.focus()
        }
        return
      }

      if (e.key === '?') {
        e.preventDefault()
        setHelpOpen(o => !o)
      }
    }

    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pathname, base, router, paletteOpen, helpOpen])

  return (
    <>
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} agent={agent} />
      <ShortcutsHelp open={helpOpen} onClose={() => setHelpOpen(false)} />
    </>
  )
}
