import type { Metadata } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import './globals.css'
import { DataProvider } from '@/contexts/DataContext'
import PosthogProvider from './PosthogProvider'
import KeyboardShortcuts from '@/components/KeyboardShortcuts'

const geistSans = Geist({
  subsets: ['latin'],
  variable: '--font-sans',
})

const geistMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
})

const description = 'Run Myne locally to explore Claude Code and Codex sessions, tokens, tools, commands and projects. Usage analytics are optional.'

export const metadata: Metadata = {
  title: {
    default: 'Myne — AI session analytics',
    template: '%s — Myne',
  },
  description,
  metadataBase: new URL('https://myne.r16ilabs.com'),
  openGraph: {
    title: 'Myne — AI session analytics',
    description,
    url: 'https://myne.r16ilabs.com',
    siteName: 'Myne',
    type: 'website',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Myne — AI session analytics',
    description,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
    },
  },
  alternates: {
    canonical: 'https://myne.r16ilabs.com',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`dark ${geistSans.variable} ${geistMono.variable}`}>
      <body className="font-sans bg-canvas text-ink min-h-screen antialiased">
        <PosthogProvider>
          <DataProvider>
            {children}
            <KeyboardShortcuts />
          </DataProvider>
        </PosthogProvider>
      </body>
    </html>
  )
}
