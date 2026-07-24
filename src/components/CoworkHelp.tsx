'use client'

import { useState } from 'react'

// Chrome's File System Access API blocks ~/Library (and follows symlinks into
// it), so Cowork data has to be mirrored to an ordinary folder first. This
// command does that; the sync-cowork.sh script in the repo does the same thing.
const SYNC_COMMAND =
  'rsync -a --delete ~/Library/Application\\ Support/Claude*/local-agent-mode-sessions/ ~/cowork/'

interface CoworkHelpProps {
  mode: 'connect' | 'refresh'
  onClose: () => void
  /** Only used in 'connect' mode — opens the folder picker. */
  onSelectFolder?: () => void
}

export default function CoworkHelp({ mode, onClose, onSelectFolder }: CoworkHelpProps) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(SYNC_COMMAND)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* clipboard unavailable — user can select the text manually */
    }
  }

  const isConnect = mode === 'connect'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-canvas/80 p-4"
      onClick={onClose}
    >
      <div
        className="card w-full max-w-lg p-6"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-start gap-3 mb-4">
          <span className="mt-1 w-1.5 h-1.5 rounded-full bg-cowork flex-shrink-0" />
          <div>
            <p className="microlabel mb-1.5">Cowork</p>
            <h2 className="text-base text-ink">
              {isConnect ? 'Connect Cowork data' : 'Update Cowork data'}
            </h2>
            <p className="text-sm text-ink-dim mt-1 leading-relaxed">
              {isConnect ? (
                <>
                  Cowork sessions live under <code className="font-mono text-xs text-ink">~/Library</code>, which
                  the browser can&apos;t open directly (a symlink won&apos;t work either — Chrome
                  blocks the real path). Copy them to <code className="font-mono text-xs text-ink">~/cowork</code>{' '}
                  first, then choose that folder.
                </>
              ) : (
                <>
                  Cowork data is a local snapshot in <code className="font-mono text-xs text-ink">~/cowork</code>.
                  Re-run this to pull in new sessions, then refresh again.
                </>
              )}
            </p>
          </div>
        </div>

        {/* Command with copy button */}
        <div className="relative">
          <pre className="bg-overlay border border-line rounded p-3 pr-16 font-mono text-xs overflow-x-auto text-ink-dim whitespace-pre-wrap break-all">
            {SYNC_COMMAND}
          </pre>
          <button
            onClick={copy}
            className="absolute top-2 right-2 font-mono text-[11px] px-2 py-1 rounded border border-line text-ink-faint hover:text-ink hover:border-line-strong transition-colors"
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>

        <div className="flex justify-end gap-2 mt-5">
          <button
            onClick={onClose}
            className="text-sm px-3 py-1.5 rounded text-ink-dim hover:text-ink hover:bg-overlay transition-colors"
          >
            {isConnect ? 'Cancel' : 'Done'}
          </button>
          {isConnect && (
            <button
              onClick={onSelectFolder}
              className="text-sm px-3 py-1.5 rounded border border-cowork/25 bg-cowork/10 text-cowork hover:bg-cowork/15 transition-colors"
            >
              Choose folder
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
