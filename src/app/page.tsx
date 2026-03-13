'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import { Volume2, VolumeX, ChevronLeft, ChevronRight, RotateCcw, Heart, Shield, AlertTriangle, CheckCircle, QrCode, BarChart3, Users, Clock, TrendingUp, ArrowLeft, Download } from 'lucide-react'

// 问卷题目数据（共19道题）
const questions = [
  { id: 1, text: '您的年龄是否超过40岁？', category: '年龄因素' },
  { id: 2, text: '您的母亲或父亲是否曾被诊断为骨质疏松或有过脆性骨折史（如轻微碰撞后骨折）？', category: '家族史' },
  { id: 3, text: '您父母中一人有驼背？', category: '家族史' },
  { id: 4, text: '您成年后是否曾经因为轻微的外力（如从站立高度跌倒）而发生过骨折？', category: '既往病史' },
  { id: 5, text: '您是否经常摔倒（去年超过1次），或因为身体较虚弱而担心摔倒？', category: '身体状况' },
  { id: 6, text: '您40岁以后身高是否减少3cm以上？', category: '身体状况' },
  { id: 7, text: '您的体重是否较轻（BMI < 19 kg/m²）或体型偏瘦？', category: '体重因素', note: 'BMI计算公式=体重（kg）/身高（m）²' },
  { id: 8, text: '您是否目前或曾经长期服用类固醇激素连续超过3个月？', category: '用药史' },
  { id: 9, text: '您是否患有类风湿关节炎？', category: '疾病史' },
  { id: 10, text: '您是否被诊断出有甲状腺功能亢进或甲状旁腺功能亢进、1型糖尿病、克罗恩病、乳糜泻、炎症性肠病等影响营养吸收的消化系统疾病或营养不良？', category: '疾病史' },
  { id: 11, text: '女性回答：是否在45岁或以前停经？', category: '女性专属', genderNote: '女性' },
  { id: 12, text: '女性回答：除了怀孕、绝经或子宫切除外，是否曾停经超过12个月？', category: '女性专属', genderNote: '女性' },
  { id: 13, text: '女性回答：是否在50岁前切除卵巢又没有服用雌/孕激素补充剂？', category: '女性专属', genderNote: '女性' },
  { id: 14, text: '男性回答：是否出现过阳痿、性欲减退或其他雄激素过低的相关症状？', category: '男性专属', genderNote: '男性' },
  { id: 15, text: '您是否经常大量饮酒（每天饮用超过2个单位的乙醇，相当于啤酒1斤、葡萄酒3两或白酒1两）？', category: '生活习惯' },
  { id: 16, text: '您目前是否吸烟？曾经是否有吸烟？', category: '生活习惯' },
  { id: 17, text: '您是否每天运动量少于30分钟（包括做家务、走路和跑步等）？', category: '运动习惯' },
  { id: 18, text: '您是否不能食用乳制品，又没有补充钙剂？', category: '饮食习惯' },
  { id: 19, text: '您是否每天从事户外活动时间少于10分钟（缺乏阳光照射），又没有补充维生素D？', category: '生活习惯' },
]

const questionTexts = questions.map(q => q.text)

type PageState = 'welcome' | 'quiz' | 'result' | 'admin'
interface Answer { questionId: number; answer: 'yes' | 'no' | null; timeSpent: number }

// 统计数据类型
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

// 生成唯一访客ID
const getVisitorId = () => {
  if (typeof window === 'undefined') return ''
  let visitorId = localStorage.getItem('visitorId')
  if (!visitorId) {
    visitorId = 'visitor_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9)
    localStorage.setItem('visitorId', visitorId)
  }
  return visitorId
}

export default function Home() {
  const [pageState, setPageState] = useState<PageState>('welcome')
  const [currentQuestion, setCurrentQuestion] = useState(0)
  const [answers, setAnswers] = useState<Answer[]>(questions.map(q => ({ questionId: q.id, answer: null, timeSpent: 0 })))
  const [voiceEnabled, setVoiceEnabled] = useState(true)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [showQRCode, setShowQRCode] = useState(false)
  
  // 统计相关状态
  const [sessionId, setSessionId] = useState('')
  const [questionStartTime, setQuestionStartTime] = useState(Date.now())
  const [totalStartTime, setTotalStartTime] = useState(Date.now())
  
  // 管理后台状态
  const [stats, setStats] = useState<Stats | null>(null)
  const [statsLoading, setStatsLoading] = useState(false)
  
  // 长按检测
  const logoPressTimer = useRef<NodeJS.Timeout | null>(null)
  const [logoPressProgress, setLogoPressProgress] = useState(0)

  // 检查URL参数
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      if (params.get('admin') === 'true') {
        setPageState('admin')
        fetchStats()
      }
    }
  }, [])

  // 初始化会话
  useEffect(() => {
    if (pageState === 'admin') return
    const sid = 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9)
    setSessionId(sid)
    setTotalStartTime(Date.now())
    
    fetch('/api/analytics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'page_view',
        visitorId: getVisitorId(),
        sessionId: sid,
        timestamp: Date.now(),
        userAgent: navigator.userAgent,
        referrer: document.referrer,
        url: window.location.href
      })
    }).catch(() => {})
  }, [pageState])

  // 获取统计数据
  const fetchStats = async () => {
    setStatsLoading(true)
    try {
      const res = await fetch('/api/analytics?action=stats')
      if (!res.ok) throw new Error('获取数据失败')
      const data = await res.json()
      setStats(data)
    } catch (e) {
      console.error('获取统计数据失败', e)
    } finally {
      setStatsLoading(false)
    }
  }

  // 导出数据
  const exportData = async () => {
    try {
      const res = await fetch('/api/analytics?action=export&type=all')
      if (!res.ok) throw new Error('导出失败')
      const data = await res.json()
      
      // 创建CSV内容
      let csvContent = ''
      
      // 完成数据
      if (data.completions && data.completions.length > 0) {
        csvContent += '完成测试数据\n'
        csvContent += '访客ID,会话ID,得分,风险等级,完成时间(秒),时间戳\n'
        data.completions.forEach((c: any) => {
          csvContent += `${c.visitorId},${c.sessionId},${c.score},${c.riskLevel},${Math.round(c.totalTime/1000)},${new Date(c.timestamp).toLocaleString('zh-CN')}\n`
        })
        csvContent += '\n\n'
      }
      
      // 答题数据
      if (data.answers && data.answers.length > 0) {
        csvContent += '答题明细数据\n'
        csvContent += '访客ID,会话ID,题号,答案,用时(毫秒),时间戳\n'
        data.answers.forEach((a: any) => {
          csvContent += `${a.visitorId},${a.sessionId},${a.questionIndex + 1},${a.answer === 'yes' ? '是' : '否'},${a.timeSpent},${new Date(a.timestamp).toLocaleString('zh-CN')}\n`
        })
      }
      
      // 下载文件
      const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `骨质疏松问卷数据_${new Date().toISOString().split('T')[0]}.csv`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
      
      alert(`导出成功！\n完成测试：${data.completions?.length || 0} 条\n答题记录：${data.answers?.length || 0} 条`)
    } catch (e) {
      alert('导出失败，请稍后重试')
      console.error('导出失败', e)
    }
  }

  // 计算总分
  const calculateScore = useCallback(() => answers.reduce((sum, a) => sum + (a.answer === 'yes' ? 1 : 0), 0), [answers])
  const getRiskFactors = useCallback(() => answers.filter(a => a.answer === 'yes').map(a => questions.find(q => q.id === a.questionId)).filter(Boolean), [answers])
  const getRiskLevel = useCallback(() => {
    const score = calculateScore()
    if (score >= 6) return 'high'
    if (score > 0) return 'medium'
    return 'low'
  }, [calculateScore])

  // 生成语音
  const generateSpeech = useCallback(async (text: string) => {
    if (!voiceEnabled || !text) return
    try {
      const res = await fetch('/api/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, voice: 'tongtong', speed: 0.85 }) })
      if (!res.ok) return
      const blob = await res.blob()
      if (audioUrl) URL.revokeObjectURL(audioUrl)
      setAudioUrl(URL.createObjectURL(blob))
    } catch (e) { console.error(e) }
  }, [voiceEnabled, audioUrl])

  useEffect(() => { if (audioUrl && voiceEnabled && audioRef.current) { audioRef.current.src = audioUrl; audioRef.current.play().catch(() => {}) } }, [audioUrl, voiceEnabled])
  useEffect(() => { if (pageState === 'quiz' && questions[currentQuestion]) { setQuestionStartTime(Date.now()); generateSpeech(`第${currentQuestion + 1}题，${questions[currentQuestion].text}`) } }, [pageState, currentQuestion, generateSpeech])
  useEffect(() => { if (pageState === 'welcome' && voiceEnabled) generateSpeech('欢迎参加骨质疏松症风险评估测试。本测试共有19道题目，请根据您的实际情况回答。') }, [pageState, voiceEnabled, generateSpeech])
  useEffect(() => { if (pageState === 'result') generateSpeech(`测试完成。您的总得分为${calculateScore()}分。`) }, [pageState, calculateScore, generateSpeech])

  // 处理答案选择
  const handleAnswer = async (answer: 'yes' | 'no') => {
    const timeSpent = Date.now() - questionStartTime
    const newAnswers = [...answers]
    newAnswers[currentQuestion] = { questionId: questions[currentQuestion].id, answer, timeSpent }
    setAnswers(newAnswers)

    fetch('/api/analytics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'answer',
        visitorId: getVisitorId(),
        sessionId,
        questionId: questions[currentQuestion].id,
        questionIndex: currentQuestion,
        answer,
        timeSpent,
        timestamp: Date.now()
      })
    }).catch(() => {})

    setTimeout(() => {
      if (currentQuestion < questions.length - 1) {
        setCurrentQuestion(p => p + 1)
      } else {
        const score = newAnswers.reduce((sum, a) => sum + (a.answer === 'yes' ? 1 : 0), 0)
        const level = score >= 6 ? 'high' : score > 0 ? 'medium' : 'low'
        const totalTime = Date.now() - totalStartTime
        
        fetch('/api/analytics', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'complete',
            visitorId: getVisitorId(),
            sessionId,
            score,
            riskLevel: level,
            totalTime,
            answers: newAnswers.map(a => ({ questionId: a.questionId, answer: a.answer })),
            timestamp: Date.now()
          })
        }).catch(() => {})
        
        setPageState('result')
      }
    }, 300)
  }

  const toggleVoice = (enabled: boolean) => { setVoiceEnabled(enabled); if (!enabled && audioRef.current) { audioRef.current.pause(); audioRef.current.currentTime = 0 } }
  const restart = () => { setCurrentQuestion(0); setAnswers(questions.map(q => ({ questionId: q.id, answer: null, timeSpent: 0 }))); setPageState('welcome'); setShowQRCode(false); setTotalStartTime(Date.now()) }

  // Logo长按处理
  const handleLogoPressStart = () => {
    setLogoPressProgress(0)
    let progress = 0
    logoPressTimer.current = setInterval(() => {
      progress += 10
      setLogoPressProgress(progress / 30 * 100)
      if (progress >= 30) {
        if (logoPressTimer.current) clearInterval(logoPressTimer.current)
        setPageState('admin')
        fetchStats()
      }
    }, 100)
  }

  const handleLogoPressEnd = () => {
    if (logoPressTimer.current) {
      clearInterval(logoPressTimer.current)
      setLogoPressProgress(0)
    }
  }

  // 渲染管理后台
  const renderAdmin = () => {
    if (statsLoading || !stats) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-100">
          <div className="text-xl text-gray-600">加载统计数据中...</div>
        </div>
      )
    }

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
              <Button onClick={exportData} variant="outline">
                <Download className="w-4 h-4 mr-2" />导出数据
              </Button>
              <Button onClick={fetchStats} variant="outline">刷新数据</Button>
              <Button onClick={() => { setPageState('welcome'); window.history.pushState({}, '', '/') }} variant="outline">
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
            <p>💡 提示：访问 <code className="bg-gray-200 px-2 py-1 rounded">您的域名/?admin=true</code> 可直接进入管理后台</p>
            <p className="mt-1">✅ 数据已持久化存储在Vercel KV数据库中，不会丢失</p>
          </div>
        </div>
      </div>
    )
  }

  const renderWelcome = () => (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-gradient-to-b from-rose-50 to-orange-50">
      <div className="max-w-md w-full">
        <Card className="border-0 shadow-xl bg-white/90 backdrop-blur">
          <CardContent className="p-8 text-center">
            {/* 语音开关 */}
            <div className="flex items-center justify-center gap-3 mb-8">
              {voiceEnabled ? <Volume2 className="w-6 h-6 text-rose-500" /> : <VolumeX className="w-6 h-6 text-gray-400" />}
              <Switch checked={voiceEnabled} onCheckedChange={toggleVoice} className="data-[state=checked]:bg-rose-500" />
              <Label className="text-lg text-gray-600">语音播报</Label>
            </div>

            {/* Logo - 长按3秒进入管理后台 */}
            <div className="mb-8 relative">
              <div 
                className="w-24 h-24 mx-auto mb-6 bg-gradient-to-br from-rose-400 to-orange-400 rounded-full flex items-center justify-center shadow-lg cursor-pointer select-none relative overflow-hidden"
                onMouseDown={handleLogoPressStart}
                onMouseUp={handleLogoPressEnd}
                onMouseLeave={handleLogoPressEnd}
                onTouchStart={handleLogoPressStart}
                onTouchEnd={handleLogoPressEnd}
              >
                {/* 长按进度环 */}
                {logoPressProgress > 0 && (
                  <div 
                    className="absolute inset-0 border-4 border-white rounded-full"
                    style={{
                      background: `conic-gradient(white ${logoPressProgress}%, transparent ${logoPressProgress}%)`
                    }}
                  />
                )}
                <Heart className="w-12 h-12 text-white relative z-10" />
              </div>
              <h1 className="text-3xl font-bold text-gray-800 mb-3">骨质疏松症风险评估</h1>
              <p className="text-lg text-gray-500">国际骨质疏松基金会一分钟测试题</p>
            </div>

            <div className="bg-rose-50 rounded-2xl p-6 mb-8">
              <p className="text-lg text-gray-700">本测试共有<span className="font-bold text-rose-600">19道</span>题目，请根据您的实际情况回答"是"或"否"。</p>
              <p className="text-base text-gray-500 mt-3">测试结果仅供参考，如有疑问请咨询专业医生</p>
            </div>

            <Button onClick={() => setPageState('quiz')} className="w-full h-14 text-xl font-semibold bg-gradient-to-r from-rose-500 to-orange-500 hover:from-rose-600 hover:to-orange-600 text-white rounded-2xl shadow-lg">开始测试</Button>
            <Button variant="outline" onClick={() => setShowQRCode(!showQRCode)} className="w-full h-12 mt-4 text-lg border-2 border-rose-200 text-rose-600 hover:bg-rose-50 rounded-xl"><QrCode className="w-5 h-5 mr-2" />分享测试二维码</Button>
            {showQRCode && <div className="mt-6 p-4 bg-white rounded-xl border-2 border-rose-100"><p className="text-sm text-gray-500 mb-3">扫描二维码开始测试</p><div className="w-48 h-48 mx-auto bg-gray-100 rounded-lg flex items-center justify-center"><img src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(typeof window !== 'undefined' ? window.location.origin : '')}`} alt="二维码" className="w-44 h-44" /></div></div>}
          </CardContent>
        </Card>
      </div>
    </div>
  )

  const renderQuiz = () => {
    const q = questions[currentQuestion]
    const progress = ((currentQuestion + 1) / questions.length) * 100
    return (
      <div className="min-h-screen flex flex-col bg-gradient-to-b from-rose-50 to-orange-50">
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur shadow-sm">
          <div className="max-w-md mx-auto px-4 py-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-lg font-medium text-gray-600">第 {currentQuestion + 1} / {questions.length} 题</span>
              <div className="flex items-center gap-2">{voiceEnabled ? <Volume2 className="w-5 h-5 text-rose-500" /> : <VolumeX className="w-5 h-5 text-gray-400" />}<Switch checked={voiceEnabled} onCheckedChange={toggleVoice} className="data-[state=checked]:bg-rose-500" /></div>
            </div>
            <Progress value={progress} className="h-2 bg-rose-100 [&>div]:bg-gradient-to-r [&>div]:from-rose-500 [&>div]:to-orange-500" />
          </div>
        </div>
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full">
            <Card className="border-0 shadow-xl bg-white/90 backdrop-blur">
              <CardContent className="p-8">
                <div className="inline-block px-4 py-1.5 bg-rose-100 text-rose-600 rounded-full text-base font-medium mb-6">{q.category}{q.genderNote && ` · ${q.genderNote}专属`}</div>
                <h2 className="text-2xl font-semibold text-gray-800 leading-relaxed mb-4">{q.text}</h2>
                {q.note && <p className="text-lg text-gray-500 mb-6 bg-gray-50 p-3 rounded-lg">💡 {q.note}</p>}
                <div className="grid grid-cols-2 gap-4 mt-8">
                  <Button onClick={() => handleAnswer('yes')} className={`h-16 text-xl font-semibold rounded-xl ${answers[currentQuestion]?.answer === 'yes' ? 'bg-rose-500 text-white' : 'border-2 border-rose-200 text-rose-600 hover:bg-rose-50'}`}>是</Button>
                  <Button onClick={() => handleAnswer('no')} className={`h-16 text-xl font-semibold rounded-xl ${answers[currentQuestion]?.answer === 'no' ? 'bg-gray-500 text-white' : 'border-2 border-gray-200 text-gray-600 hover:bg-gray-50'}`}>否</Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
        <div className="sticky bottom-0 bg-white/95 backdrop-blur border-t border-gray-100">
          <div className="max-w-md mx-auto px-4 py-4">
            <div className="flex items-center justify-between">
              <Button onClick={() => { setCurrentQuestion(p => p - 1); setQuestionStartTime(Date.now()) }} disabled={currentQuestion === 0} variant="outline" className="h-12 px-6 text-lg rounded-xl border-2 border-gray-200"><ChevronLeft className="w-5 h-5 mr-1" />上一题</Button>
              <Button onClick={() => { if (currentQuestion < questions.length - 1) { setCurrentQuestion(p => p + 1) } else { setPageState('result') } }} disabled={!answers[currentQuestion]?.answer} className="h-12 px-6 text-lg bg-gradient-to-r from-rose-500 to-orange-500 text-white rounded-xl">{currentQuestion === questions.length - 1 ? '查看结果' : '下一题'}<ChevronRight className="w-5 h-5 ml-1" /></Button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const renderResult = () => {
    const score = calculateScore()
    const level = getRiskLevel()
    const factors = getRiskFactors()
    return (
      <div className="min-h-screen flex flex-col bg-gradient-to-b from-rose-50 to-orange-50">
        <div className="flex-1 p-6 pb-24">
          <div className="max-w-md mx-auto">
            <Card className="border-0 shadow-xl bg-white/90 backdrop-blur mb-6">
              <CardContent className="p-8 text-center">
                <div className="mb-6"><div className={`w-32 h-32 mx-auto rounded-full flex items-center justify-center shadow-lg ${level === 'high' ? 'bg-gradient-to-br from-red-400 to-red-600' : level === 'medium' ? 'bg-gradient-to-br from-amber-400 to-orange-500' : 'bg-gradient-to-br from-green-400 to-emerald-500'}`}><div className="text-center"><div className="text-4xl font-bold text-white">{score}</div><div className="text-sm text-white/80">分</div></div></div></div>
                <h2 className="text-2xl font-bold mb-4">{level === 'high' ? <span className="text-red-600 flex items-center justify-center gap-2"><AlertTriangle className="w-6 h-6" />高风险</span> : level === 'medium' ? <span className="text-amber-600 flex items-center justify-center gap-2"><Shield className="w-6 h-6" />中风险</span> : <span className="text-green-600 flex items-center justify-center gap-2"><CheckCircle className="w-6 h-6" />低风险</span>}</h2>
                <div className={`p-4 rounded-xl text-left ${level === 'high' ? 'bg-red-50 border border-red-100' : level === 'medium' ? 'bg-amber-50 border border-amber-100' : 'bg-green-50 border border-green-100'}`}>
                  {level === 'high' && <p className="text-lg text-gray-700">您的骨质疏松症发生风险为<span className="font-bold text-red-600">高风险（＞70%）</span>，建议您主动去医院（内分泌科、骨科、老年科）咨询，并接受<span className="font-bold">DXA骨密度检查</span>，这是最直接、准确的发现方法。不应等待出现疼痛或身高变矮。早期发现，才能进行有效干预，预防骨折发生。</p>}
                  {level === 'medium' && <p className="text-lg text-gray-700">您的骨质疏松症发生风险为<span className="font-bold text-amber-600">中风险</span>，应尽早接受专业骨质疏松症检查，并开展骨质疏松症风险管理。建议您主动去医院（内分泌科、骨科、老年科）咨询，并接受<span className="font-bold">DXA骨密度检查</span>，这是最直接、准确的发现方法。不应等待出现疼痛或身高变矮。早期发现，才能进行有效干预，预防骨折发生。</p>}
                  {level === 'low' && <p className="text-lg text-gray-700">您的骨质疏松症发生风险为低风险。</p>}
                </div>
              </CardContent>
            </Card>
            {factors.length > 0 && <Card className="border-0 shadow-xl bg-white/90 backdrop-blur"><CardContent className="p-6"><h3 className="text-xl font-bold text-gray-800 mb-4 flex items-center gap-2"><AlertTriangle className="w-5 h-5 text-amber-500" />您的风险因素</h3><div className="space-y-3">{factors.map((f, i) => <div key={i} className="flex items-start gap-3 p-3 bg-amber-50 rounded-lg"><span className="flex-shrink-0 w-6 h-6 bg-amber-500 text-white rounded-full flex items-center justify-center text-sm font-bold">{i + 1}</span><div><span className="inline-block px-2 py-0.5 bg-amber-100 text-amber-700 rounded text-xs mb-1">{f?.category}</span><p className="text-base text-gray-700">{f?.text}</p></div></div>)}</div></CardContent></Card>}
            <Card className="border-0 shadow-xl bg-white/90 backdrop-blur mt-6"><CardContent className="p-6 text-center"><h3 className="text-xl font-bold text-gray-800 mb-4">分享测试</h3><p className="text-base text-gray-500 mb-4">扫描二维码，让家人朋友也来测试</p><div className="w-40 h-40 mx-auto bg-gray-100 rounded-lg flex items-center justify-center"><img src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(typeof window !== 'undefined' ? window.location.origin : '')}`} alt="二维码" className="w-36 h-36" /></div></CardContent></Card>
          </div>
        </div>
        <div className="sticky bottom-0 bg-white/95 backdrop-blur border-t border-gray-100"><div className="max-w-md mx-auto px-4 py-4"><Button onClick={restart} className="w-full h-14 text-xl font-semibold bg-gradient-to-r from-rose-500 to-orange-500 text-white rounded-xl shadow-lg"><RotateCcw className="w-5 h-5 mr-2" />重新测试</Button></div></div>
      </div>
    )
  }

  return (
    <>
      <audio ref={audioRef} className="hidden" />
      {pageState === 'welcome' && renderWelcome()}
      {pageState === 'quiz' && renderQuiz()}
      {pageState === 'result' && renderResult()}
      {pageState === 'admin' && renderAdmin()}
    </>
  )
}
