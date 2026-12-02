// 领域模型：与 supabase/schema.sql 的表结构一一对应，
// 同一套类型同时服务本地 mock client 与真实 Supabase client。

export type ScaffoldTier = 'basic' | 'advanced' | 'weak'

export const TIER_LABELS: Record<ScaffoldTier, string> = {
  basic: '基础支架',
  advanced: '进阶支架',
  weak: '弱化支架',
}

export const TIER_HINTS: Record<ScaffoldTier, string> = {
  basic: '填空式 · 跟着句式写',
  advanced: '提问大框 · 先想后写',
  weak: '极简提示 · 自由发挥',
}

export type SectionKey = 'tip' | 'start' | 'body1' | 'body2' | 'end'

export const SECTION_KEYS: SectionKey[] = ['tip', 'start', 'body1', 'body2', 'end']

export const SECTION_LABELS: Record<SectionKey, string> = {
  tip: '审题',
  start: '开头',
  body1: '中段 1',
  body2: '中段 2',
  end: '结尾',
}

export type UnitStatus = 'current' | 'unlocked' | 'locked'

export interface Unit {
  id: string
  no: string
  title: string
  type: string
  grade: string
  status: UnitStatus
}

/** 某单元某档位下，单个模块的引导提示 */
export interface ScaffoldPrompt {
  section: SectionKey
  text: string
}

/** 某单元某档位的完整支架（5 个模块提示） */
export interface UnitScaffold {
  unitId: string
  tier: ScaffoldTier
  prompts: ScaffoldPrompt[]
}

export interface Draft {
  id: string
  userId: string
  unitId: string
  tier: ScaffoldTier
  /** 学生各模块已填内容，与档位解耦：切换档位不丢内容 */
  sections: Partial<Record<SectionKey, string>>
  createdAt: string
  updatedAt: string
}

/** 版本留痕：按模块独立记录，用于思考过程可视化 */
export interface DraftVersion {
  id: string
  draftId: string
  section: SectionKey
  /** 该模块内自增版本号 */
  version: number
  /** 内容快照 */
  content: string
  createdAt: string
}

export interface LearningTag {
  id: string
  draftId: string
  label: string
  createdAt: string
}

export type UserRole = 'student' | 'teacher' | 'parent'

export interface User {
  id: string
  name: string
  grade: string
  role: UserRole
}

/** 演示用内置学生身份（切片一不做登录） */
export const DEMO_USER: User = {
  id: 'demo-student-001',
  name: '马良',
  grade: '六年级',
  role: 'student',
}

/** 统一数据接口：mock 与 Supabase 两种实现，UI 只依赖此接口 */
export interface DataClient {
  getCurrentUser(): Promise<User>
  getUnits(): Promise<Unit[]>
  getScaffold(unitId: string, tier: ScaffoldTier): Promise<UnitScaffold>
  ensureDraft(userId: string, unitId: string, tier: ScaffoldTier): Promise<Draft>
  getDraft(userId: string, unitId: string): Promise<Draft | null>
  setDraftTier(draftId: string, tier: ScaffoldTier): Promise<Draft>
  /** 更新某模块内容并追加一条版本记录；内容未变化则不追加 */
  upsertDraftSection(draft: Draft, section: SectionKey, content: string): Promise<DraftVersion>
  listVersions(draftId: string, section: SectionKey): Promise<DraftVersion[]>
  getTags(draftId: string): Promise<LearningTag[]>
  upsertTags(draftId: string, labels: string[]): Promise<void>
}
