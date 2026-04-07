import Sidebar from '@/components/Sidebar'

export default function ClaudeLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Sidebar basePath="/claude" agent="claude" />
      <main className="ml-56 min-h-screen">
        {children}
      </main>
    </>
  )
}
