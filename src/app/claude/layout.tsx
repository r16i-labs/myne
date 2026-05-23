'use client'

import Sidebar from '@/components/Sidebar'
import FolderPicker from '@/components/FolderPicker'
import { useData } from '@/contexts/DataContext'

export default function ClaudeLayout({ children }: { children: React.ReactNode }) {
  const { claude, connectClaude, fsSupported } = useData()

  if (!claude.handle || claude.error) {
    return (
      <FolderPicker
        agent="claude"
        onConnect={connectClaude}
        loading={claude.loading}
        error={claude.error}
        fsSupported={fsSupported}
      />
    )
  }

  return (
    <>
      <Sidebar basePath="/claude" agent="claude" />
      <main className="ml-56 min-h-screen">
        {claude.loading ? (
          <div className="p-8 flex items-center justify-center min-h-64">
            <div className="text-center">
              <div className="inline-block w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
              <p className="text-sm text-slate-500 mt-3">Loading Claude Code data…</p>
            </div>
          </div>
        ) : (
          children
        )}
      </main>
    </>
  )
}
