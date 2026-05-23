import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { DataProvider } from '@/contexts/DataContext'
import PosthogProvider from './PosthogProvider'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Myne',
  description: 'Your AI coding agent, reflected back at you.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className={`${inter.className} bg-[#0b0f1a] text-slate-100 min-h-screen`}>
        <PosthogProvider>
          <DataProvider>
            {children}
          </DataProvider>
        </PosthogProvider>
      </body>
    </html>
  )
}
