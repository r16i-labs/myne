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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-xl shadow-2xl p-6"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-start gap-3 mb-4">
          <span className="mt-0.5 w-2 h-2 rounded-full bg-violet-400 flex-shrink-0" />
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              {isConnect ? 'Connect Cowork data' : 'Update Cowork data'}
            </h2>
            <p className="text-sm text-slate-400 mt-1 leading-relaxed">
              {isConnect ? (
                <>
                  Cowork sessions live under <code className="text-slate-300">~/Library</code>, which
                  the browser can&apos;t open directly (a symlink won&apos;t work either — Chrome
                  blocks the real path). Copy them to <code className="text-slate-300">~/cowork</code>{' '}
                  first, then choose that folder.
                </>
              ) : (
                <>
                  Cowork data is a local snapshot in <code className="text-slate-300">~/cowork</code>.
                  Re-run this to pull in new sessions, then refresh again.
                </>
              )}
            </p>
          </div>
        </div>

        {/* Command with copy button */}
        <div className="relative">
          <pre className="text-xs bg-slate-950 border border-slate-800 rounded-lg px-3 py-3 pr-16 overflow-x-auto text-slate-300 font-mono whitespace-pre-wrap break-all">
            {SYNC_COMMAND}
          </pre>
          <button
            onClick={copy}
            className="absolute top-2 right-2 text-xs px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>

        <div className="flex justify-end gap-2 mt-5">
          <button
            onClick={onClose}
            className="text-sm px-3 py-1.5 rounded-lg text-slate-400 hover:bg-slate-800 transition-colors"
          >
            {isConnect ? 'Cancel' : 'Done'}
          </button>
          {isConnect && (
            <button
              onClick={onSelectFolder}
              className="text-sm px-3 py-1.5 rounded-lg font-medium text-violet-200 bg-violet-600/25 border border-violet-600/50 hover:bg-violet-600/40 transition-colors"
            >
              Choose folder
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
