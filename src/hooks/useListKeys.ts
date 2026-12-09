'use client'

import { useEffect, useState } from 'react'

function isTypingTarget(el: EventTarget | null): boolean {
  const n = el as HTMLElement | null
  if (!n) return false
  return n.tagName === 'INPUT' || n.tagName === 'TEXTAREA' || n.tagName === 'SELECT' || n.isContentEditable
}

/**
 * Roving j/k (and arrow) selection over a list of `count` items.
 * `Enter` fires `onSelect(index)`. Returns the selected index (-1 = none).
 * Pass count=0 to disable (e.g. when keyboard nav is off for a table).
 */
export function useListKeys(count: number, onSelect: (index: number) => void): number {
  const [index, setIndex] = useState(-1)

  // Keep selection in range when the list shrinks under us.
  useEffect(() => {
    setIndex(i => (i >= count ? count - 1 : i))
  }, [count])

  useEffect(() => {
    if (count === 0) return
    const onKey = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'j' || e.key === 'ArrowDown') {
        e.preventDefault()
        setIndex(i => Math.min(count - 1, i + 1))
      } else if (e.key === 'k' || e.key === 'ArrowUp') {
        e.preventDefault()
        setIndex(i => Math.max(0, i - 1))
      } else if (e.key === 'Enter' && index >= 0) {
        e.preventDefault()
        onSelect(index)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [count, index, onSelect])

  return index
}
