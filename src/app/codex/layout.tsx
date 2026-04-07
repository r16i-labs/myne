import Sidebar from '@/components/Sidebar'

export default function CodexLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Sidebar basePath="/codex" agent="codex" />
      <main className="ml-56 min-h-screen">
        {children}
      </main>
    </>
  )
}
