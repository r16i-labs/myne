import { NextResponse } from 'next/server'
import { getCodexCommandPatterns } from '@/lib/parse-codex'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const data = getCodexCommandPatterns()
    return NextResponse.json(data)
  } catch (err) {
    console.error('Failed to get codex command patterns', err)
    return NextResponse.json({ error: 'Failed to load command patterns' }, { status: 500 })
  }
}
