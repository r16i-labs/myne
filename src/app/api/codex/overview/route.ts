import { NextResponse } from 'next/server'
import { getCodexOverviewData } from '@/lib/parse-codex'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const data = getCodexOverviewData()
    return NextResponse.json(data)
  } catch (err) {
    return NextResponse.json(
      { error: 'Failed to load Codex overview', detail: String(err) },
      { status: 500 }
    )
  }
}
