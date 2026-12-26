'use client'

import Sidebar from '@/components/Sidebar'
import NoData from '@/components/NoData'
import { useData } from '@/contexts/DataContext'

export default function ClaudeLayout({ children }: { children: React.ReactNode }) {
  const { claude, mode } = useData()

  if (mode !== 'local' || !claude.handle || claude.error) {
    return <NoData agent="claude" mode={mode} error={claude.error} />
  }

  return (
    <>
      <Sidebar basePath="/claude" agent="claude" />
      <main className="app-main ml-56 min-h-screen">
        {claude.loading ? (
          <div className="p-8 flex items-center justify-center min-h-64">
            <div className="text-center">
              <div className="inline-block w-5 h-5 border border-claude border-t-transparent rounded-full animate-spin" />
              <p className="microlabel mt-4">Loading Claude Code data…</p>
            </div>
          </div>
        ) : (
          children
        )}
      </main>
    </>
  )
}
