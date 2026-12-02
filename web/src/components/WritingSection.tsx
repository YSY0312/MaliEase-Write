import { useEffect, useRef, useState } from 'react'
import { db } from '../lib/db'
import type { Draft, DraftVersion, SectionKey } from '../lib/types'
import ModuleEditor from './ModuleEditor'
import VersionTimeline from './VersionTimeline'

interface WritingSectionProps {
  draft: Draft
  section: SectionKey
  prompt: string
  value: string
  versions: DraftVersion[]
  onChange: (value: string) => void
  /** 保存成功后通知父组件刷新该模块版本与学情标签 */
  onSaved: (section: SectionKey) => void
}

/**
 * 写作模块容器：在 ModuleEditor 之上叠加
 * 1) 防抖（800ms）自动保存 → db.upsertDraftSection 追加版本；
 * 2) 版本历史时间线入口（VersionTimeline）。
 * 仅当用户编辑过（touched）才保存，避免挂载 / StrictMode 双调用写空版本；
 * 用 touched 而非"值==初始值"判断，避免用户删空内容时被误判为未改动而不保存（经验 100002597）。
 * 版本列表由父组件统一持有（单一事实源），便于跨模块计算学情标签。
 */
export default function WritingSection({
  draft,
  section,
  prompt,
  value,
  versions,
  onChange,
  onSaved,
}: WritingSectionProps) {
  const [showTimeline, setShowTimeline] = useState(false)
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const touched = useRef(false)

  const handleChange = (v: string) => {
    touched.current = true
    onChange(v)
  }

  // 防抖自动保存
  useEffect(() => {
    if (!touched.current) return
    const timer = setTimeout(async () => {
      try {
        await db.upsertDraftSection(draft, section, value)
        setSavedAt(new Date().toISOString())
        onSaved(section)
      } catch {
        /* 保存失败静默，不打断输入 */
      }
    }, 800)
    return () => clearTimeout(timer)
  }, [value, draft, section, onSaved])

  return (
    <div>
      <ModuleEditor section={section} prompt={prompt} value={value} onChange={handleChange} />
      <div className="flex items-center justify-between mt-1.5 px-1">
        <button
          type="button"
          onClick={() => setShowTimeline(s => !s)}
          className="text-xs text-muted hover:text-brand-600"
        >
          版本历史{versions.length > 0 ? `（${versions.length}）` : ''}
          {showTimeline ? ' · 收起' : ' · 展开'}
        </button>
        {savedAt && <span className="text-xs text-muted">已自动保存</span>}
      </div>
      {showTimeline && <VersionTimeline versions={versions} />}
    </div>
  )
}
