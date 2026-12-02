interface TagChipsProps {
  tags: string[]
}

/**
 * 学情标签展示区：仅展示过程性文本标签，不出现任何分数 / 等级 / 星级（AC-7）。
 */
export default function TagChips({ tags }: TagChipsProps) {
  if (!tags || tags.length === 0) return null
  return (
    <div className="flex flex-wrap gap-1.5">
      {tags.map(tag => (
        <span
          key={tag}
          className="text-xs px-2.5 py-1 rounded-full bg-brand-50 text-brand-700 border border-brand-100"
        >
          {tag}
        </span>
      ))}
    </div>
  )
}
