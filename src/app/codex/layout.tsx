'use client'

import Sidebar from '@/components/Sidebar'
import FolderPicker from '@/components/FolderPicker'
import { useData } from '@/contexts/DataContext'

export default function CodexLayout({ children }: { children: React.ReactNode }) {
  const { codex, connectCodex, fsSupported } = useData()

  if (!codex.handle || codex.error) {
    return (
      <FolderPicker
        agent="codex"
        onConnect={connectCodex}
        loading={codex.loading}
        error={codex.error}
        fsSupported={fsSupported}
      />
    )
  }

  return (
    <>
      <Sidebar basePath="/codex" agent="codex" />
      <main className="ml-56 min-h-screen">
        {codex.loading ? (
          <div className="p-8 flex items-center justify-center min-h-64">
            <div className="text-center">
              <div className="inline-block w-6 h-6 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
              <p className="text-sm text-slate-500 mt-3">Loading Codex data…</p>
            </div>
          </div>
        ) : (
          children
        )}
      </main>
    </>
  )
}
