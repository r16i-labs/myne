'use client'

interface Props {
  open: boolean
  onClose: () => void
}

const GROUPS: { title: string; rows: [string[], string][] }[] = [
  {
    title: 'Global',
    rows: [
      [['⌘', 'K'], 'Command palette'],
      [['⌘', '1'], 'Switch to Claude'],
      [['⌘', '2'], 'Switch to Codex'],
      [['?'], 'This cheatsheet'],
      [['Esc'], 'Close overlay'],
    ],
  },
  {
    title: 'Go to',
    rows: [
      [['g', 'd'], 'Dashboard'],
      [['g', 's'], 'Sessions'],
      [['g', 'p'], 'Projects'],
      [['g', 't'], 'Tools'],
      [['g', 'a'], 'Analytics'],
      [['g', 'c'], 'Commands'],
    ],
  },
  {
    title: 'Lists & search',
    rows: [
      [['j'], 'Next row'],
      [['k'], 'Previous row'],
      [['↵'], 'Open selected row'],
      [['/'], 'Focus search'],
    ],
  },
]

function Keys({ keys }: { keys: string[] }) {
  return (
    <span className="flex items-center gap-1">
      {keys.map((k, i) => (
        <kbd
          key={i}
          className="min-w-5 text-center font-mono text-[11px] px-1.5 py-0.5 rounded-sm border border-line bg-overlay text-ink-dim"
        >
          {k}
        </kbd>
      ))}
    </span>
  )
}

export default function ShortcutsHelp({ open, onClose }: Props) {
  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-canvas/80 p-4"
      onClick={onClose}
    >
      <div className="card w-full max-w-md p-6" onClick={e => e.stopPropagation()}>
        <p className="microlabel mb-1.5">Keyboard</p>
        <h2 className="text-base text-ink mb-4">Shortcuts</h2>
        <div className="space-y-5">
          {GROUPS.map(group => (
            <div key={group.title}>
              <p className="microlabel mb-2">{group.title}</p>
              <div className="space-y-1.5">
                {group.rows.map(([keys, label]) => (
                  <div key={label} className="flex items-center justify-between gap-4">
                    <span className="text-sm text-ink-dim">{label}</span>
                    <Keys keys={keys} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
