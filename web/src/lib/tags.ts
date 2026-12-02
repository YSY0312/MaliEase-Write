import type { Draft, DraftVersion, SectionKey } from './types'

/** 参与写作完成度与修改痕迹统计的模块（tip 审题不计入） */
const WRITING_SECTIONS: SectionKey[] = ['start', 'body1', 'body2', 'end']

const SHORT_LABEL: Record<SectionKey, string> = {
  tip: '审题',
  start: '开头',
  body1: '中段一',
  body2: '中段二',
  end: '结尾',
}

/**
 * 规则化学情标签：基于各模块是否完成、各模块版本次数生成文本标签。
 * 只产出过程性描述，不含任何分数 / 等级 / 星级（平台规则 #4）。
 * 规则硬编码于此，后续可下放教师端配置。
 */
export function deriveLearningTags(
  draft: Draft,
  versionsBySection: Partial<Record<SectionKey, DraftVersion[]>>,
): string[] {
  const labels: string[] = []
  let completed = 0

  for (const section of WRITING_SECTIONS) {
    const content = (draft.sections[section] ?? '').trim()
    if (content) {
      labels.push(`已完成${SHORT_LABEL[section]}`)
      completed += 1
    }
  }

  // 修改痕迹：任一模块保存≥2版即视为反复打磨
  const maxVersions = Math.max(
    0,
    ...WRITING_SECTIONS.map(s => versionsBySection[s]?.length ?? 0),
  )
  if (maxVersions >= 2) {
    labels.push(`反复打磨中（最高 ${maxVersions} 稿）`)
  }

  if (completed === 0) {
    labels.push('尚未动笔')
  } else if (completed < WRITING_SECTIONS.length) {
    labels.push('写作进行中')
  } else {
    labels.push('初稿已完成')
  }

  return labels
}
