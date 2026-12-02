import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { TIER_LABELS } from '../lib/types'
import type { ScaffoldTier } from '../lib/types'

/** 本页为前端模拟：所有数据存于 localStorage（key 前缀 maliease:ca:），不写真实后端 */
const PREFIX = 'maliease:ca:'

interface BasicValues {
  review: string
  selectActivity: string
  selectOther: string
  surface: string
  point: string
  feeling: string
  opening: string
  ending: string
}

interface AdvancedValues {
  center: string
  surface: string
  point: string
  feelingEnd: string
}

interface WeakValues {
  full: string
}

interface FillRecord {
  id: string
  tier: ScaffoldTier
  moduleId: string
  moduleLabel: string
  preview: string
  savedAt: string
}

const EMPTY_BASIC: BasicValues = {
  review: '',
  selectActivity: '',
  selectOther: '',
  surface: '',
  point: '',
  feeling: '',
  opening: '',
  ending: '',
}
const EMPTY_ADVANCED: AdvancedValues = { center: '', surface: '', point: '', feelingEnd: '' }
const EMPTY_WEAK: WeakValues = { full: '' }

const ACTIVITY_OPTIONS = ['拔河', '接力赛', '联欢会', '其他']

const TIER_OPTIONS: { value: ScaffoldTier; label: string }[] = [
  { value: 'basic', label: '基础支架' },
  { value: 'advanced', label: '进阶支架' },
  { value: 'weak', label: '弱化支架' },
]

/** 各模块的「小问号」知识点（只讲思路，不给现成句子） */
const HELP: Record<string, string> = {
  review: '中心感受是文章的灵魂。先想清楚：你想让读者感受到什么？是热闹、紧张，还是温暖、感动？想清楚再动笔，文章就不容易散。',
  select: '选你印象最深、有话可写的那一次活动。如果选「其他」，请在补充框里写清楚活动名称，越具体越好写。',
  surface: '「面」是对全场整体的描写——人多不多、声音怎样、气氛如何，用一两句话勾勒出整体画面，先不写具体某一个人。',
  point: '「点」是把镜头对准一位同学，写他的动作、神态、语言，让这个画面「立」起来。点面结合，就是整体勾勒加个体特写。',
  feeling: '写活动结束后你真实的心情和想法，可以点明这次活动让你懂得了什么，这是文章的中心所在。',
  opening: '开头要交代活动背景，能吸引读者往下读。可以从场面切入，也可以从心情切入，但不要太长。',
  ending: '结尾要回应开头或中心，收束全文，给读者留点回味，避免草草收场。',
  center: '用一句话写出你想表达的核心感受，全文围绕它展开。',
  feelingEnd: '先写活动后的心情与想法，再自然收束全文，回应中心。',
  full: '点面结合 = 先写整体场面（面），再聚焦一个人写特写（点）。自由发挥，记得把两者都用上。',
}

function useLocalStorage<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key)
      return raw ? (JSON.parse(raw) as T) : initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      /* 存储不可用时忽略 */
    }
  }, [key, value])
  return [value, setValue] as const
}

function formatTime(iso: string): string {
  try {
    const d = new Date(iso)
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
  } catch {
    return iso
  }
}

function uid(): string {
  return `rec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

function previewOf(text: string): string {
  const t = text.replace(/\s+/g, ' ').trim()
  return t ? t.slice(0, 40) + (t.length > 40 ? '…' : '') : '（空）'
}

const INPUT_CLS =
  'w-full rounded-xl border border-cream-200 bg-cream-50/40 px-3 py-2 text-sm text-ink ' +
  'placeholder:text-muted focus:border-brand-400 focus:bg-white focus:outline-none'

interface ModuleCardProps {
  label: string
  help: string
  savedLabel: string
  onSave: () => void
  big?: boolean
  children: ReactNode
}

/** 单个模块卡片：标题 + 可收起小问号帮助 + 输入区 + 独立保存按钮 */
function ModuleCard({ label, help, savedLabel, onSave, big, children }: ModuleCardProps) {
  const [open, setOpen] = useState(false)
  return (
    <section className="rounded-2xl bg-white border border-cream-200 shadow-soft p-5">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h3 className="font-bold text-ink">{label}</h3>
        <button
          type="button"
          onClick={() => setOpen(o => !o)}
          aria-expanded={open}
          className={
            'shrink-0 text-xs px-2.5 py-1 rounded-full border ' +
            (open
              ? 'bg-brand-500 text-white border-brand-500'
              : 'bg-cream-50 text-brand-600 border-brand-200 hover:bg-brand-50')
          }
        >
          {open ? '收起帮助' : '小问号 ?'}
        </button>
      </div>

      {open && (
        <div className="mb-3 rounded-xl bg-brand-50 border border-brand-100 p-3 text-sm text-ink leading-relaxed">
          <span className="font-medium text-brand-700">本课知识点：</span>
          {help}
        </div>
      )}

      <div className={big ? 'text-base' : ''}>{children}</div>

      <div className="flex items-center justify-between mt-3 gap-2 flex-wrap">
        <button
          type="button"
          onClick={onSave}
          className="px-4 py-2 rounded-xl text-sm font-medium bg-brand-500 text-white hover:bg-brand-600 shadow-soft"
        >
          保存本条草稿
        </button>
        <span className="text-xs text-muted">{savedLabel}</span>
      </div>
    </section>
  )
}

/** 侧边参考示例卡（仅基础档展示） */
function ExampleCard() {
  return (
    <aside className="rounded-2xl bg-white border border-cream-200 shadow-soft p-5 lg:sticky lg:top-4 h-fit">
      <div className="text-xs font-medium text-brand-700 bg-brand-50 border border-brand-100 rounded-lg px-2 py-1 inline-block">
        参考示例，请勿直接抄写
      </div>
      <div className="mt-3 space-y-3 text-sm text-ink leading-relaxed">
        <div>
          <div className="text-xs text-muted mb-1">「面」的示例</div>
          <p className="bg-cream-50 rounded-lg p-2 border border-cream-200">
            操场上人声鼎沸，加油声一浪高过一浪，全班同学都站了起来。
          </p>
        </div>
        <div>
          <div className="text-xs text-muted mb-1">「点」的示例</div>
          <p className="bg-cream-50 rounded-lg p-2 border border-cream-200">
            只见他身子往后一仰，脸涨得通红，双手死死攥住绳子，脚像钉在地上一样。
          </p>
        </div>
        <p className="text-xs text-muted">
          这就是「先写整体场面，再聚焦一个人」的点面结合。示例仅供理解方法，请用自己的话来写。
        </p>
      </div>
    </aside>
  )
}

export default function ColorfulActivityPage() {
  const [tier, setTier] = useLocalStorage<ScaffoldTier>(`${PREFIX}tier`, 'basic')
  const [basic, setBasic] = useLocalStorage<BasicValues>(`${PREFIX}basic`, EMPTY_BASIC)
  const [advanced, setAdvanced] = useLocalStorage<AdvancedValues>(`${PREFIX}advanced`, EMPTY_ADVANCED)
  const [weak, setWeak] = useLocalStorage<WeakValues>(`${PREFIX}weak`, EMPTY_WEAK)
  const [records, setRecords] = useLocalStorage<FillRecord[]>(`${PREFIX}records`, [])
  const [submitted, setSubmitted] = useState(false)

  const pushRecord = (t: ScaffoldTier, moduleId: string, moduleLabel: string, content: string) => {
    const rec: FillRecord = {
      id: uid(),
      tier: t,
      moduleId,
      moduleLabel,
      preview: previewOf(content),
      savedAt: new Date().toISOString(),
    }
    setRecords(prev => [rec, ...prev])
  }

  const savedLabelFor = (t: ScaffoldTier, moduleId: string): string => {
    const r = records.find(x => x.tier === t && x.moduleId === moduleId)
    return r ? `已保存 · ${formatTime(r.savedAt)}` : '未保存'
  }

  const sortedRecords = [...records].sort((a, b) => (a.savedAt < b.savedAt ? 1 : -1))

  return (
    <div>
      <Link to="/student/units" className="text-sm text-brand-600 hover:underline">
        ← 返回单元列表
      </Link>

      {/* 顶部：标题 + 训练目标 + 档位切换 */}
      <header className="mt-3 mb-5">
        <div className="text-xs text-muted">第 02 单元 · 记事作文</div>
        <div className="flex items-baseline gap-3 mt-1 flex-wrap">
          <h1 className="text-2xl font-bold text-ink">《多彩的活动》</h1>
          <span className="text-xs text-brand-600 bg-brand-50 border border-brand-100 rounded-full px-2 py-0.5">
            本课训练目标：点面结合
          </span>
        </div>
      </header>

      {/* 三档单选控件（默认基础） */}
      <div className="mb-5 rounded-2xl bg-white border border-cream-200 p-4 shadow-soft">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm text-muted mr-1">支架档位</span>
          {TIER_OPTIONS.map(opt => {
            const active = opt.value === tier
            return (
              <label
                key={opt.value}
                className={
                  'px-4 py-2 rounded-xl text-sm font-medium border cursor-pointer select-none ' +
                  (active
                    ? 'bg-brand-500 text-white border-brand-500 shadow-soft'
                    : 'bg-cream-50 text-ink border-cream-200 hover:border-brand-300 hover:bg-brand-50')
                }
              >
                <input
                  type="radio"
                  name="scaffold-tier"
                  value={opt.value}
                  checked={active}
                  onChange={() => setTier(opt.value)}
                  className="sr-only"
                />
                {opt.label}
              </label>
            )
          })}
        </div>
      </div>

      {/* 档位内容区：key 触发平滑淡入 */}
      <div key={tier} className="animate-ca-fade">
        {tier === 'basic' && (
          <div className="grid gap-4 lg:grid-cols-[1fr_18rem]">
            <div className="space-y-4">
              <ModuleCard
                label="1. 审题"
                help={HELP.review}
                savedLabel={savedLabelFor('basic', 'review')}
                onSave={() => pushRecord('basic', 'review', '审题', basic.review)}
              >
                <textarea
                  rows={3}
                  className={INPUT_CLS}
                  placeholder="我想表达的中心感受是什么？"
                  value={basic.review}
                  onChange={e => setBasic(b => ({ ...b, review: e.target.value }))}
                />
              </ModuleCard>

              <ModuleCard
                label="2. 选材"
                help={HELP.select}
                savedLabel={savedLabelFor('basic', 'select')}
                onSave={() =>
                  pushRecord(
                    'basic',
                    'select',
                    '选材',
                    `活动：${basic.selectActivity || '未选'}${basic.selectOther ? `（${basic.selectOther}）` : ''}`,
                  )
                }
              >
                <div className="flex flex-wrap gap-2 mb-2">
                  {ACTIVITY_OPTIONS.map(opt => {
                    const active = basic.selectActivity === opt
                    return (
                      <label
                        key={opt}
                        className={
                          'px-3 py-1.5 rounded-lg text-sm border cursor-pointer ' +
                          (active
                            ? 'bg-brand-500 text-white border-brand-500'
                            : 'bg-cream-50 text-ink border-cream-200 hover:border-brand-300')
                        }
                      >
                        <input
                          type="radio"
                          name="activity"
                          value={opt}
                          checked={active}
                          onChange={() => setBasic(b => ({ ...b, selectActivity: opt }))}
                          className="sr-only"
                        />
                        {opt}
                      </label>
                    )
                  })}
                </div>
                <input
                  type="text"
                  className={INPUT_CLS}
                  placeholder="选「其他」或想补充时，在此写清楚活动名称"
                  value={basic.selectOther}
                  onChange={e => setBasic(b => ({ ...b, selectOther: e.target.value }))}
                />
              </ModuleCard>

              <ModuleCard
                label="3. “面”描写"
                help={HELP.surface}
                savedLabel={savedLabelFor('basic', 'surface')}
                onSave={() => pushRecord('basic', 'surface', '面描写', basic.surface)}
              >
                <textarea
                  rows={4}
                  className={INPUT_CLS}
                  placeholder="写全场所有人的整体场面"
                  value={basic.surface}
                  onChange={e => setBasic(b => ({ ...b, surface: e.target.value }))}
                />
              </ModuleCard>

              <ModuleCard
                label="4. “点”特写"
                help={HELP.point}
                savedLabel={savedLabelFor('basic', 'point')}
                onSave={() => pushRecord('basic', 'point', '点特写', basic.point)}
              >
                <textarea
                  rows={4}
                  className={INPUT_CLS}
                  placeholder="挑选一位同学，写他的动作、神态"
                  value={basic.point}
                  onChange={e => setBasic(b => ({ ...b, point: e.target.value }))}
                />
              </ModuleCard>

              <ModuleCard
                label="5. 个人感受"
                help={HELP.feeling}
                savedLabel={savedLabelFor('basic', 'feeling')}
                onSave={() => pushRecord('basic', 'feeling', '个人感受', basic.feeling)}
              >
                <textarea
                  rows={3}
                  className={INPUT_CLS}
                  placeholder="活动结束后你的心情、想法"
                  value={basic.feeling}
                  onChange={e => setBasic(b => ({ ...b, feeling: e.target.value }))}
                />
              </ModuleCard>

              <ModuleCard
                label="6. 开头"
                help={HELP.opening}
                savedLabel={savedLabelFor('basic', 'opening')}
                onSave={() => pushRecord('basic', 'opening', '开头', basic.opening)}
              >
                <textarea
                  rows={3}
                  className={INPUT_CLS}
                  placeholder="写一个能吸引读者的开头"
                  value={basic.opening}
                  onChange={e => setBasic(b => ({ ...b, opening: e.target.value }))}
                />
              </ModuleCard>

              <ModuleCard
                label="7. 结尾"
                help={HELP.ending}
                savedLabel={savedLabelFor('basic', 'ending')}
                onSave={() => pushRecord('basic', 'ending', '结尾', basic.ending)}
              >
                <textarea
                  rows={3}
                  className={INPUT_CLS}
                  placeholder="写一个收束全文、留点回味的结尾"
                  value={basic.ending}
                  onChange={e => setBasic(b => ({ ...b, ending: e.target.value }))}
                />
              </ModuleCard>
            </div>
            <ExampleCard />
          </div>
        )}

        {tier === 'advanced' && (
          <div className="space-y-4">
            <ModuleCard
              label="1. 你的写作中心？"
              help={HELP.center}
              savedLabel={savedLabelFor('advanced', 'center')}
              onSave={() => pushRecord('advanced', 'center', '写作中心', advanced.center)}
              big
            >
              <p className="text-sm text-muted mb-2">用一句话写出你最想表达的感受，全文围绕它展开。</p>
              <textarea
                rows={3}
                className={INPUT_CLS}
                placeholder="写下你的写作中心"
                value={advanced.center}
                onChange={e => setAdvanced(a => ({ ...a, center: e.target.value }))}
              />
            </ModuleCard>

            <ModuleCard
              label="2. 描写活动整体场面（面）"
              help={HELP.surface}
              savedLabel={savedLabelFor('advanced', 'surface')}
              onSave={() => pushRecord('advanced', 'surface', '整体场面·面', advanced.surface)}
              big
            >
              <p className="text-sm text-muted mb-2">俯瞰全场，写整体的人、声、气氛，先勾勒大画面。</p>
              <textarea
                rows={6}
                className={INPUT_CLS}
                placeholder="自由描写整体场面"
                value={advanced.surface}
                onChange={e => setAdvanced(a => ({ ...a, surface: e.target.value }))}
              />
            </ModuleCard>

            <ModuleCard
              label="3. 写一个同学的特写（点）"
              help={HELP.point}
              savedLabel={savedLabelFor('advanced', 'point')}
              onSave={() => pushRecord('advanced', 'point', '同学特写·点', advanced.point)}
              big
            >
              <p className="text-sm text-muted mb-2">聚焦一位同学，写他的动作、神态、语言，让画面立起来。</p>
              <textarea
                rows={6}
                className={INPUT_CLS}
                placeholder="自由描写一位同学的特写"
                value={advanced.point}
                onChange={e => setAdvanced(a => ({ ...a, point: e.target.value }))}
              />
            </ModuleCard>

            <ModuleCard
              label="4. 写下你的感受与结尾"
              help={HELP.feelingEnd}
              savedLabel={savedLabelFor('advanced', 'feelingEnd')}
              onSave={() => pushRecord('advanced', 'feelingEnd', '感受与结尾', advanced.feelingEnd)}
              big
            >
              <p className="text-sm text-muted mb-2">先写活动后的心情想法，再自然收束结尾、回应中心。</p>
              <textarea
                rows={6}
                className={INPUT_CLS}
                placeholder="写下你的感受与结尾"
                value={advanced.feelingEnd}
                onChange={e => setAdvanced(a => ({ ...a, feelingEnd: e.target.value }))}
              />
            </ModuleCard>
          </div>
        )}

        {tier === 'weak' && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-brand-50 border border-brand-100 p-4 text-sm text-brand-700">
              记得运用点面结合。
            </div>
            <ModuleCard
              label="全文自由写"
              help={HELP.full}
              savedLabel={savedLabelFor('weak', 'full')}
              onSave={() => pushRecord('weak', 'full', '全文', weak.full)}
              big
            >
              <textarea
                rows={16}
                className={INPUT_CLS}
                placeholder="在这里自由完成你的习作，记得用上点面结合。"
                value={weak.full}
                onChange={e => setWeak(w => ({ ...w, full: e.target.value }))}
              />
            </ModuleCard>
          </div>
        )}
      </div>

      {/* 底部：草稿时间线 + 提交 + 免责 */}
      <section className="mt-8 rounded-2xl bg-white border border-cream-200 shadow-soft p-5">
        <h2 className="font-bold text-ink mb-1">草稿时间线</h2>
        <p className="text-xs text-muted mb-3">模拟 fill_records 记录：每次「保存本条草稿」都会留痕，可回看思考过程。</p>
        {sortedRecords.length === 0 ? (
          <div className="text-sm text-muted py-6 text-center border border-dashed border-cream-200 rounded-xl">
            还没有保存记录，填写后点击「保存本条草稿」即可留痕。
          </div>
        ) : (
          <ul className="divide-y divide-cream-100">
            {sortedRecords.map(r => (
              <li key={r.id} className="py-2.5 flex items-start gap-3">
                <span className="text-xs text-muted shrink-0 mt-0.5">{formatTime(r.savedAt)}</span>
                <span
                  className={
                    'text-xs px-2 py-0.5 rounded-full shrink-0 border ' +
                    (r.tier === 'basic'
                      ? 'bg-brand-50 text-brand-700 border-brand-100'
                      : r.tier === 'advanced'
                        ? 'bg-cream-100 text-ink border-cream-200'
                        : 'bg-white text-muted border-cream-200')
                  }
                >
                  {TIER_LABELS[r.tier]}
                </span>
                <span className="text-sm font-medium text-ink shrink-0">{r.moduleLabel}</span>
                <span className="text-sm text-muted break-all">{r.preview}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-6 flex flex-col items-center gap-2 pb-6">
        <button
          type="button"
          onClick={() => setSubmitted(true)}
          className="px-6 py-2.5 rounded-xl text-sm font-medium bg-ink text-white hover:opacity-90 shadow-soft"
        >
          提交习作
        </button>
        {submitted && (
          <p className="text-xs text-brand-600">
            已提交（模拟）：教师端可查看你的习作与过程留痕记录。
          </p>
        )}
        <p className="text-xs text-muted">本平台仅提供构思引导，不自动生成作文。</p>
      </div>
    </div>
  )
}
