import { useState } from 'react'
import type { DraftVersion } from '../lib/types'

interface VersionTimelineProps {
  versions: DraftVersion[]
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

/**
 * 分模块版本留痕时间线：列出该模块全部版本（降序），
 * 点击某版本展示其内容快照——思考过程可视化（AC-4）。
 */
export default function VersionTimeline({ versions }: VersionTimelineProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null)

  if (versions.length === 0) {
    return (
      <div className="mt-2 text-xs text-muted px-1">暂无历史版本，开始写作后会自动留痕。</div>
    )
  }

  const selected = versions.find(v => v.id === selectedId) ?? versions[0]

  return (
    <div className="mt-2 rounded-xl bg-cream-50 border border-cream-200 p-3">
      <div className="flex flex-wrap gap-1.5 mb-2">
        {versions.map(v => (
          <button
            key={v.id}
            type="button"
            onClick={() => setSelectedId(v.id)}
            className={
              'text-xs px-2 py-1 rounded-lg border ' +
              (v.id === selected.id
                ? 'bg-brand-500 text-white border-brand-500'
                : 'bg-white border-cream-200 text-ink hover:border-brand-300')
            }
          >
            v{v.version} · {formatTime(v.createdAt)}
          </button>
        ))}
      </div>
      <div className="text-xs text-muted mb-1">第 {selected.version} 版内容快照：</div>
      <pre className="whitespace-pre-wrap break-words text-sm text-ink bg-white rounded-lg p-3 border border-cream-200 max-h-40 overflow-auto">
        {selected.content || '（空）'}
      </pre>
    </div>
  )
}
