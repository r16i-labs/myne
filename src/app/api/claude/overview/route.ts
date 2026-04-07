import { NextResponse } from 'next/server'
import { getOverviewData } from '@/lib/parse-claude'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const data = getOverviewData()
    return NextResponse.json(data)
  } catch (err) {
    return NextResponse.json(
      { error: 'Failed to load overview data', detail: String(err) },
      { status: 500 }
    )
  }
}
