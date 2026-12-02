import { SECTION_LABELS } from '../lib/types'
import type { SectionKey } from '../lib/types'

interface ModuleEditorProps {
  section: SectionKey
  /** 当前档位下该模块的引导提示 */
  prompt: string
  /** 学生已填内容（tip 审题段只读，不传值） */
  value: string
  onChange: (value: string) => void
  placeholder?: string
}

/**
 * 单个模块编辑器：
 * - tip（审题）：只读引导卡，不渲染输入框；
 * - start / body1 / body2 / end：提示卡 + 文本输入框。
 * Task 5 将在此处挂载"版本历史"时间线。
 */
export default function ModuleEditor({ section, prompt, value, onChange, placeholder }: ModuleEditorProps) {
  const isTip = section === 'tip'
  return (
    <section className="rounded-2xl bg-white border border-cream-200 p-5 shadow-soft">
      <h3 className="font-semibold text-ink mb-2 flex items-center gap-2">
        <span className="text-brand-600">{SECTION_LABELS[section]}</span>
        {isTip && <span className="text-xs text-muted font-normal">（审题引导，仅供参考）</span>}
      </h3>
      <div className="rounded-xl bg-cream-50 border border-cream-200 p-3 mb-3 text-sm leading-relaxed whitespace-pre-wrap text-ink/90">
        {prompt ? prompt : <span className="text-muted">（暂无提示）</span>}
      </div>
      {!isTip && (
        <textarea
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder ?? '在这里写下你的内容…'}
          rows={4}
          className="w-full rounded-xl border border-cream-200 bg-cream-50/40 px-4 py-3 text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-brand-300 focus:border-brand-300"
        />
      )}
    </section>
  )
}
