import { NextRequest, NextResponse } from 'next/server'
import { getSessionDetail } from '@/lib/parse-claude'

export const dynamic = 'force-dynamic'

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const detail = getSessionDetail(id)

    if (!detail) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 })
    }

    // Limit entries to avoid huge payloads
    const entries = detail.entries.slice(0, 400)

    return NextResponse.json({ ...detail, entries })
  } catch (err) {
    return NextResponse.json(
      { error: 'Failed to load session', detail: String(err) },
      { status: 500 }
    )
  }
}
