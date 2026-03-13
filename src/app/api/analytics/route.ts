import { NextRequest, NextResponse } from 'next/server'
import { storePageView, storeAnswer, storeCompletion, getStats, getAllCompletions, getAllAnswers } from '@/lib/kv-store'

export async function POST(req: NextRequest) {
  try {
    const data = await req.json()
    const { type } = data

    switch (type) {
      case 'page_view':
        await storePageView({
          visitorId: data.visitorId,
          sessionId: data.sessionId,
          timestamp: data.timestamp,
          userAgent: data.userAgent,
          referrer: data.referrer,
          url: data.url
        })
        break

      case 'answer':
        await storeAnswer({
          visitorId: data.visitorId,
          sessionId: data.sessionId,
          questionId: data.questionId,
          questionIndex: data.questionIndex,
          answer: data.answer,
          timeSpent: data.timeSpent,
          timestamp: data.timestamp
        })
        break

      case 'complete':
        await storeCompletion({
          visitorId: data.visitorId,
          sessionId: data.sessionId,
          score: data.score,
          riskLevel: data.riskLevel,
          totalTime: data.totalTime,
          answers: data.answers,
          timestamp: data.timestamp
        })
        break
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Analytics error:', error)
    return NextResponse.json({ error: 'Failed to record analytics' }, { status: 500 })
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const action = searchParams.get('action')

    if (action === 'stats') {
      const stats = await getStats()
      return NextResponse.json(stats)
    }

    if (action === 'export') {
      const type = searchParams.get('type') || 'completions'
      
      if (type === 'completions') {
        const completions = await getAllCompletions()
        return NextResponse.json({ data: completions })
      }
      
      if (type === 'answers') {
        const answers = await getAllAnswers()
        return NextResponse.json({ data: answers })
      }
      
      if (type === 'all') {
        const [completions, answers] = await Promise.all([
          getAllCompletions(),
          getAllAnswers()
        ])
        return NextResponse.json({ completions, answers })
      }
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    console.error('Analytics GET error:', error)
    return NextResponse.json({ error: 'Failed to get analytics' }, { status: 500 })
  }
}
