import { kv } from '@vercel/kv'

// KV存储的key前缀
const PREFIX = 'osteoporosis:'

// 数据类型定义
interface PageViewData {
  visitorId: string
  sessionId: string
  timestamp: number
  userAgent: string
  referrer: string
  url: string
}

interface AnswerData {
  visitorId: string
  sessionId: string
  questionId: number
  questionIndex: number
  answer: 'yes' | 'no'
  timeSpent: number
  timestamp: number
}

interface CompletionData {
  visitorId: string
  sessionId: string
  score: number
  riskLevel: 'high' | 'medium' | 'low'
  totalTime: number
  answers: Array<{ questionId: number; answer: 'yes' | 'no' | null }>
  timestamp: number
}

// 存储页面访问
export async function storePageView(data: PageViewData) {
  const id = `pv:${Date.now()}:${Math.random().toString(36).substr(2, 9)}`
  await kv.hset(`${PREFIX}pageview:${id}`, data)
  await kv.lpush(`${PREFIX}pageviews:list`, id)
  await kv.incr(`${PREFIX}stats:totalPageViews`)
  await kv.sadd(`${PREFIX}visitors:unique`, data.visitorId)
}

// 存储答题数据
export async function storeAnswer(data: AnswerData) {
  const id = `ans:${Date.now()}:${Math.random().toString(36).substr(2, 9)}`
  await kv.hset(`${PREFIX}answer:${id}`, data)
  await kv.lpush(`${PREFIX}answers:list`, id)
  
  // 更新每题统计
  const qKey = `${PREFIX}question:${data.questionIndex}`
  if (data.answer === 'yes') {
    await kv.hincrby(qKey, 'yesCount', 1)
  } else {
    await kv.hincrby(qKey, 'noCount', 1)
  }
  await kv.hincrby(qKey, 'totalTime', data.timeSpent)
  await kv.hincrby(qKey, 'totalCount', 1)
}

// 存储完成数据
export async function storeCompletion(data: CompletionData) {
  const id = `comp:${Date.now()}:${Math.random().toString(36).substr(2, 9)}`
  await kv.hset(`${PREFIX}completion:${id}`, data)
  await kv.lpush(`${PREFIX}completions:list`, id)
  await kv.incr(`${PREFIX}stats:totalCompletions`)
  
  // 更新风险等级统计
  await kv.hincrby(`${PREFIX}stats:riskDistribution`, data.riskLevel, 1)
  
  // 更新分数统计
  await kv.hincrby(`${PREFIX}stats:scoreSum`, data.score)
  await kv.hincrby(`${PREFIX}stats:timeSum`, data.totalTime)
}

// 获取统计数据
export async function getStats() {
  const [
    totalPageViews,
    uniqueVisitorsCount,
    totalCompletions,
    riskDistribution,
    scoreSum,
    timeSum
  ] = await Promise.all([
    kv.get<number>(`${PREFIX}stats:totalPageViews`) || 0,
    kv.scard(`${PREFIX}visitors:unique`),
    kv.get<number>(`${PREFIX}stats:totalCompletions`) || 0,
    kv.hgetall<{ high?: number; medium?: number; low?: number }>(`${PREFIX}stats:riskDistribution`) || {},
    kv.get<number>(`${PREFIX}stats:scoreSum`) || 0,
    kv.get<number>(`${PREFIX}stats:timeSum`) || 0
  ])

  // 获取每题统计
  const questionStats = []
  for (let i = 0; i < 19; i++) {
    const qData = await kv.hgetall<{
      yesCount?: number
      noCount?: number
      totalTime?: number
      totalCount?: number
    }>(`${PREFIX}question:${i}`) || {}
    
    const yesCount = qData.yesCount || 0
    const noCount = qData.noCount || 0
    const totalCount = qData.totalCount || 0
    const totalTime = qData.totalTime || 0
    
    questionStats.push({
      questionIndex: i + 1,
      yesCount,
      noCount,
      yesRate: totalCount > 0 ? Math.round((yesCount / totalCount) * 100) : 0,
      avgTimeSpent: totalCount > 0 ? Math.round(totalTime / totalCount) : 0
    })
  }

  // 获取最近24小时数据
  const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000
  
  // 获取最近的页面访问ID列表
  const recentPVIds = await kv.lrange(`${PREFIX}pageviews:list`, 0, 500)
  let recentPageViews = 0
  for (const id of recentPVIds) {
    const timestamp = await kv.hget<number>(`${PREFIX}pageview:${id}`, 'timestamp')
    if (timestamp && timestamp > oneDayAgo) {
      recentPageViews++
    }
  }

  // 获取最近的完成ID列表
  const recentCompIds = await kv.lrange(`${PREFIX}completions:list`, 0, 200)
  let recentCompletions = 0
  for (const id of recentCompIds) {
    const timestamp = await kv.hget<number>(`${PREFIX}completion:${id}`, 'timestamp')
    if (timestamp && timestamp > oneDayAgo) {
      recentCompletions++
    }
  }

  return {
    totalPageViews: totalPageViews || 0,
    uniqueVisitors: uniqueVisitorsCount || 0,
    totalCompletions: totalCompletions || 0,
    avgScore: totalCompletions > 0 ? Math.round((scoreSum / totalCompletions) * 10) / 10 : 0,
    avgCompletionTime: totalCompletions > 0 ? Math.round((timeSum / totalCompletions) / 1000) : 0,
    riskDistribution: {
      high: riskDistribution?.high || 0,
      medium: riskDistribution?.medium || 0,
      low: riskDistribution?.low || 0
    },
    questionStats,
    recentPageViews,
    recentCompletions
  }
}

// 获取所有完成数据（用于导出）
export async function getAllCompletions(limit = 1000) {
  const ids = await kv.lrange(`${PREFIX}completions:list`, 0, limit - 1)
  const completions = []
  
  for (const id of ids) {
    const data = await kv.hgetall<CompletionData>(`${PREFIX}completion:${id}`)
    if (data) {
      completions.push(data)
    }
  }
  
  return completions
}

// 获取所有答题数据（用于导出）
export async function getAllAnswers(limit = 5000) {
  const ids = await kv.lrange(`${PREFIX}answers:list`, 0, limit - 1)
  const answers = []
  
  for (const id of ids) {
    const data = await kv.hgetall<AnswerData>(`${PREFIX}answer:${id}`)
    if (data) {
      answers.push(data)
    }
  }
  
  return answers
}
