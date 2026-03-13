'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Users, Clock, TrendingUp, AlertTriangle, Shield, CheckCircle, BarChart3, ArrowLeft } from 'lucide-react'

interface Stats {
  totalPageViews: number
  uniqueVisitors: number
  totalCompletions: number
  avgScore: number
  avgCompletionTime: number
  riskDistribution: { high: number; medium: number; low: number }
  questionStats: Array<{
    questionIndex: number
    yesCount: number
    noCount: number
    yesRate: number
    avgTimeSpent: number
  }>
  recentPageViews: number
  recentCompletions: number
}

const questionTexts = [
  '您的年龄是否超过40岁？',
  '您的母亲或父亲是否曾被诊断为骨质疏松或有过脆性骨折史？',
  '您父母中一人有驼背？',
  '您成年后是否曾经因为轻微的外力而发生过骨折？',
  '您是否经常摔倒？',
  '您40岁以后身高是否减少3cm以上？',
  '您的体重是否较轻（BMI < 19）？',
  '您是否长期服用类固醇激素连续超过3个月？',
  '您是否患有类风湿关节炎？',
  '您是否被诊断出有甲状腺功能亢进等疾病？',
  '女性回答：是否在45岁或以前停经？',
  '女性回答：是否曾停经超过12个月？',
  '女性回答：是否在50岁前切除卵巢？',
  '男性回答：是否出现雄激素过低症状？',
  '您是否经常大量饮酒？',
  '您目前是否吸烟？',
  '您是否每天运动量少于30分钟？',
  '您是否不能食用乳制品又没有补充钙剂？',
  '您是否每天户外活动少于10分钟？',
]

export default function AdminPage() {
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    fetchStats()
    // 每30秒自动刷新
    const interval = setInterval(fetchStats, 30000)
    return () => clearInterval(interval)
  }, [])

  const fetchStats = async () => {
    try {
      const res = await fetch('/api/analytics?action=stats')
      if (!res.ok) throw new Error('获取数据失败')
      const data = await res.json()
      setStats(data)
      setError('')
    } catch (e) {
      setError('无法获取统计数据')
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="text-xl text-gray-600">加载中...</div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="text-center">
          <p className="text-xl text-red-600 mb-4">{error}</p>
          <Button onClick={fetchStats}>重试</Button>
        </div>
      </div>
    )
  }

  if (!stats) return null

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      <div className="max-w-6xl mx-auto">
        {/* 头部 */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-800">数据分析后台</h1>
            <p className="text-gray-500 mt-1">骨质疏松症风险评估统计</p>
          </div>
          <div className="flex gap-3">
            <Button onClick={fetchStats} variant="outline">刷新数据</Button>
            <Button onClick={() => window.location.href = '/'} variant="outline">
              <ArrowLeft className="w-4 h-4 mr-2" />返回问卷
            </Button>
          </div>
        </div>

        {/* 核心指标卡片 */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                  <Users className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">总访问量</p>
                  <p className="text-2xl font-bold text-gray-800">{stats.totalPageViews}</p>
                  <p className="text-xs text-gray-400">独立访客 {stats.uniqueVisitors}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                  <CheckCircle className="w-6 h-6 text-green-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">完成测试</p>
                  <p className="text-2xl font-bold text-gray-800">{stats.totalCompletions}</p>
                  <p className="text-xs text-gray-400">完成率 {stats.totalPageViews > 0 ? Math.round(stats.totalCompletions / stats.totalPageViews * 100) : 0}%</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-amber-100 rounded-full flex items-center justify-center">
                  <TrendingUp className="w-6 h-6 text-amber-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">平均得分</p>
                  <p className="text-2xl font-bold text-gray-800">{stats.avgScore}</p>
                  <p className="text-xs text-gray-400">满分19分</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center">
                  <Clock className="w-6 h-6 text-purple-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">平均用时</p>
                  <p className="text-2xl font-bold text-gray-800">{stats.avgCompletionTime}秒</p>
                  <p className="text-xs text-gray-400">完成测试平均时间</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* 24小时数据 */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5" />
              最近24小时
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-6">
              <div className="text-center p-4 bg-blue-50 rounded-lg">
                <p className="text-3xl font-bold text-blue-600">{stats.recentPageViews}</p>
                <p className="text-sm text-gray-500">访问量</p>
              </div>
              <div className="text-center p-4 bg-green-50 rounded-lg">
                <p className="text-3xl font-bold text-green-600">{stats.recentCompletions}</p>
                <p className="text-sm text-gray-500">完成测试</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 风险等级分布 */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle>风险等级分布</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-6">
              <div className="text-center p-6 bg-red-50 rounded-xl border-2 border-red-100">
                <AlertTriangle className="w-10 h-10 text-red-500 mx-auto mb-3" />
                <p className="text-3xl font-bold text-red-600">{stats.riskDistribution.high}</p>
                <p className="text-sm text-gray-500">高风险</p>
                <p className="text-xs text-gray-400 mt-1">
                  {stats.totalCompletions > 0 ? Math.round(stats.riskDistribution.high / stats.totalCompletions * 100) : 0}%
                </p>
              </div>
              <div className="text-center p-6 bg-amber-50 rounded-xl border-2 border-amber-100">
                <Shield className="w-10 h-10 text-amber-500 mx-auto mb-3" />
                <p className="text-3xl font-bold text-amber-600">{stats.riskDistribution.medium}</p>
                <p className="text-sm text-gray-500">中风险</p>
                <p className="text-xs text-gray-400 mt-1">
                  {stats.totalCompletions > 0 ? Math.round(stats.riskDistribution.medium / stats.totalCompletions * 100) : 0}%
                </p>
              </div>
              <div className="text-center p-6 bg-green-50 rounded-xl border-2 border-green-100">
                <CheckCircle className="w-10 h-10 text-green-500 mx-auto mb-3" />
                <p className="text-3xl font-bold text-green-600">{stats.riskDistribution.low}</p>
                <p className="text-sm text-gray-500">低风险</p>
                <p className="text-xs text-gray-400 mt-1">
                  {stats.totalCompletions > 0 ? Math.round(stats.riskDistribution.low / stats.totalCompletions * 100) : 0}%
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 每题统计 */}
        <Card>
          <CardHeader>
            <CardTitle>各题目答题统计</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-4 font-medium text-gray-500">题号</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-500">题目内容</th>
                    <th className="text-center py-3 px-4 font-medium text-gray-500">答"是"</th>
                    <th className="text-center py-3 px-4 font-medium text-gray-500">答"否"</th>
                    <th className="text-center py-3 px-4 font-medium text-gray-500">是比例</th>
                    <th className="text-center py-3 px-4 font-medium text-gray-500">平均用时</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.questionStats.map((q, i) => (
                    <tr key={i} className="border-b hover:bg-gray-50">
                      <td className="py-3 px-4 font-medium">{q.questionIndex}</td>
                      <td className="py-3 px-4 text-sm text-gray-600 max-w-xs truncate">{questionTexts[i]}</td>
                      <td className="py-3 px-4 text-center">
                        <span className="inline-block px-3 py-1 bg-rose-100 text-rose-600 rounded-full text-sm font-medium">
                          {q.yesCount}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="inline-block px-3 py-1 bg-gray-100 text-gray-600 rounded-full text-sm font-medium">
                          {q.noCount}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <div className="w-20 h-2 bg-gray-200 rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-rose-500 rounded-full" 
                              style={{ width: `${q.yesRate}%` }}
                            />
                          </div>
                          <span className="text-sm text-gray-600">{q.yesRate}%</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center text-sm text-gray-500">{q.avgTimeSpent}ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* 底部说明 */}
        <div className="mt-8 text-center text-sm text-gray-400">
          <p>数据存储在服务器内存中，重启后会清空。生产环境建议使用数据库持久化存储。</p>
          <p className="mt-1">数据每30秒自动刷新</p>
        </div>
      </div>
    </div>
  )
}
