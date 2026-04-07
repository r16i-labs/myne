import { NextResponse } from 'next/server'
import { getCodexToolCallStats } from '@/lib/parse-codex'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const { tools, totalCalls, totalNativeCalls, totalMcpCalls } = getCodexToolCallStats()
    const data = {
      tools,
      totalCalls,
      totalNativeCalls,
      totalMcpCalls,
      totalTools: tools.length,
      topTool: tools[0]?.name || '—',
    }
    return NextResponse.json(data)
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
