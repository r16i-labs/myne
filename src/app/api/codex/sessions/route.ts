import { NextRequest, NextResponse } from 'next/server'
import { getCodexSessions } from '@/lib/parse-codex'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = req.nextUrl
    const limit = parseInt(searchParams.get('limit') || '100')
    const offset = parseInt(searchParams.get('offset') || '0')
    const search = searchParams.get('search') || ''

    const result = getCodexSessions(limit, offset, search)
    return NextResponse.json({ ...result, limit, offset })
  } catch (err) {
    return NextResponse.json(
      { error: 'Failed to load Codex sessions', detail: String(err) },
      { status: 500 }
    )
  }
}
