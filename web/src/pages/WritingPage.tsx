import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { db } from '../lib/db'
import { deriveLearningTags } from '../lib/tags'
import type { Draft, DraftVersion, ScaffoldTier, SectionKey, Unit, UnitScaffold } from '../lib/types'
import TierSwitcher from '../components/TierSwitcher'
import ModuleEditor from '../components/ModuleEditor'
import WritingSection from '../components/WritingSection'
import TagChips from '../components/TagChips'

/** 可编辑的写作模块（tip 审题为只读引导，不计入） */
const WRITING_SECTIONS: SectionKey[] = ['start', 'body1', 'body2', 'end']

export default function WritingPage() {
  const { unitId } = useParams<{ unitId: string }>()
  const [unit, setUnit] = useState<Unit | null>(null)
  const [scaffold, setScaffold] = useState<UnitScaffold | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [tier, setTier] = useState<ScaffoldTier>('basic')
  /** 本地编辑态：唯一事实源是 db 中的 draft.sections；此处只承载正在编辑的内容 */
  const [sections, setSections] = useState<Partial<Record<SectionKey, string>>>({})
  /** 各模块版本列表（单一事实源，父组件统一持有，供时间线与标签共用） */
  const [versionsBySection, setVersionsBySection] = useState<Partial<Record<SectionKey, DraftVersion[]>>>({})
  const [tags, setTags] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [switching, setSwitching] = useState(false)

  /** 记录 sections 已为哪个草稿初始化过：同草稿不重复回填，避免覆盖用户正在编辑的内容 */
  const initializedFor = useRef<string | null>(null)

  const loadAllVersions = useCallback(async (draftId: string) => {
    const entries = await Promise.all(
      WRITING_SECTIONS.map(async section => [section, await db.listVersions(draftId, section)] as const),
    )
    setVersionsBySection(Object.fromEntries(entries))
  }, [])

  const refreshSection = useCallback(
    async (section: SectionKey) => {
      if (!draft) return
      const vs = await db.listVersions(draft.id, section)
      setVersionsBySection(prev => ({ ...prev, [section]: vs }))
    },
    [draft],
  )

  useEffect(() => {
    let active = true
    if (!unitId) return
    setLoading(true)
    setError(null)
    ;(async () => {
      try {
        const user = await db.getCurrentUser()
        const allUnits = await db.getUnits()
        const u = allUnits.find(x => x.id === unitId) ?? null
        if (!u) {
          if (active) {
            setError('单元不存在')
            setLoading(false)
          }
          return
        }
        const d = await db.ensureDraft(user.id, u.id, 'basic')
        if (!active) return
        setUnit(u)
        setDraft(d)
        setTier(d.tier)
        // 仅当切换到另一份草稿（不同 unit）时才用事实源回填；同一份草稿不覆盖编辑态
        if (initializedFor.current !== d.id) {
          setSections({ ...d.sections })
          initializedFor.current = d.id
        }
        const sc = await db.getScaffold(u.id, d.tier)
        if (!active) return
        setScaffold(sc)
        void loadAllVersions(d.id)
      } catch {
        if (active) setError('加载失败，请刷新重试')
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [unitId, loadAllVersions])

  // 学情标签：草稿或版本变化时重新派生并持久化（无分数，仅过程标签）
  useEffect(() => {
    if (!draft) return
    const labels = deriveLearningTags(draft, versionsBySection)
    setTags(labels)
    void db.upsertTags(draft.id, labels)
  }, [draft, versionsBySection])

  const promptMap: Partial<Record<SectionKey, string>> = scaffold
    ? Object.fromEntries(scaffold.prompts.map(p => [p.section, p.text]))
    : {}

  /** 切换档位：只换提示，本地 sections 不动 → 已填内容保留（AC-1） */
  const handleTierChange = async (next: ScaffoldTier) => {
    if (!draft || !unit || next === tier) return
    setSwitching(true)
    setTier(next)
    try {
      const sc = await db.getScaffold(unit.id, next)
      setScaffold(sc)
      const updated = await db.setDraftTier(draft.id, next)
      setDraft(updated)
    } finally {
      setSwitching(false)
    }
  }

  const handleSectionChange = (section: SectionKey, value: string) => {
    setSections(prev => ({ ...prev, [section]: value }))
  }

  if (loading) {
    return <div className="text-muted py-10">加载中…</div>
  }
  if (error) {
    return (
      <div className="py-10">
        <p className="text-ink">{error}</p>
        <Link to="/student/units" className="text-brand-600 text-sm mt-2 inline-block hover:underline">
          ← 返回单元列表
        </Link>
      </div>
    )
  }
  if (!unit || !scaffold || !draft) return null

  return (
    <div>
      <Link to="/student/units" className="text-sm text-brand-600 hover:underline">
        ← 返回单元列表
      </Link>
      <header className="mt-3 mb-5">
        <div className="text-xs text-muted">
          第 {unit.no} 单元 · {unit.type}
        </div>
        <h1 className="text-2xl font-bold text-ink mt-1">{unit.title}</h1>
      </header>

      <div className="mb-4">
        <TierSwitcher current={tier} onChange={handleTierChange} disabled={switching} />
      </div>

      <div className="mb-5 flex items-center gap-2 flex-wrap">
        <span className="text-xs text-muted">学情标签</span>
        <TagChips tags={tags} />
      </div>

      <div className="space-y-4">
        {/* 审题引导（只读） */}
        <ModuleEditor section="tip" prompt={promptMap.tip ?? ''} value="" onChange={() => {}} />
        {/* 四个写作输入区：自动保存 + 版本留痕 */}
        {WRITING_SECTIONS.map(section => (
          <WritingSection
            key={`${draft.id}-${section}`}
            draft={draft}
            section={section}
            prompt={promptMap[section] ?? ''}
            value={sections[section] ?? ''}
            versions={versionsBySection[section] ?? []}
            onChange={v => handleSectionChange(section, v)}
            onSaved={refreshSection}
          />
        ))}
      </div>
    </div>
  )
}
