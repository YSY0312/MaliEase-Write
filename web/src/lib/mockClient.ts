import type {
  DataClient,
  Draft,
  DraftVersion,
  LearningTag,
  ScaffoldTier,
  SectionKey,
  Unit,
  UnitScaffold,
  User,
} from './types'
import { DEMO_USER } from './types'
import { units } from '../data/units'
import { getScaffold } from '../data/scaffolds'

/**
 * 纯内存 Storage 实现：
 * - 作为 file:// 下 localStorage 被禁用时的回退；
 * - 也供单测注入（JXA/无浏览器环境没有 localStorage）。
 */
export class MemoryStorage implements Storage {
  private m = new Map<string, string>()
  get length(): number {
    return this.m.size
  }
  clear(): void {
    this.m.clear()
  }
  getItem(key: string): string | null {
    return this.m.has(key) ? (this.m.get(key) as string) : null
  }
  key(index: number): string | null {
    return [...this.m.keys()][index] ?? null
  }
  removeItem(key: string): void {
    this.m.delete(key)
  }
  setItem(key: string, value: string): void {
    this.m.set(key, String(value))
  }
}

function safeStorage(): Storage {
  try {
    if (typeof localStorage !== 'undefined') return localStorage
  } catch {
    /* localStorage 不可用（如 file:// 隐私模式），回退内存 */
  }
  return new MemoryStorage()
}

function uid(prefix: string): string {
  const rnd = Math.random().toString(36).slice(2, 10)
  return `${prefix}_${Date.now().toString(36)}_${rnd}`
}

const KEYS = {
  user: 'maliease:user',
  drafts: 'maliease:drafts',
  versions: 'maliease:versions',
  tags: 'maliease:tags',
} as const

function readJson<T>(storage: Storage, key: string, fallback: T): T {
  try {
    const raw = storage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function writeJson(storage: Storage, key: string, value: unknown): void {
  try {
    storage.setItem(key, JSON.stringify(value))
  } catch {
    /* 忽略写入失败（存储配额等） */
  }
}

function now(): string {
  return new Date().toISOString()
}

/**
 * 本地 mock 数据客户端：全部数据存于 localStorage（key 前缀 maliease:），
 * 结构与 supabase/schema.sql 对齐，切换到真实库时无需改 UI。
 */
export function createMockClient(storage: Storage = safeStorage()): DataClient {
  return {
    async getCurrentUser(): Promise<User> {
      let user = readJson<User | null>(storage, KEYS.user, null)
      if (!user) {
        user = { ...DEMO_USER }
        writeJson(storage, KEYS.user, user)
      }
      return user
    },

    async getUnits(): Promise<Unit[]> {
      return units
    },

    async getScaffold(unitId: string, tier: ScaffoldTier): Promise<UnitScaffold> {
      return getScaffold(unitId, tier)
    },

    async ensureDraft(userId: string, unitId: string, tier: ScaffoldTier): Promise<Draft> {
      const drafts = readJson<Draft[]>(storage, KEYS.drafts, [])
      const existing = drafts.find(d => d.userId === userId && d.unitId === unitId)
      if (existing) return existing
      const draft: Draft = {
        id: uid('draft'),
        userId,
        unitId,
        tier,
        sections: {},
        createdAt: now(),
        updatedAt: now(),
      }
      drafts.push(draft)
      writeJson(storage, KEYS.drafts, drafts)
      return draft
    },

    async getDraft(userId: string, unitId: string): Promise<Draft | null> {
      const drafts = readJson<Draft[]>(storage, KEYS.drafts, [])
      return drafts.find(d => d.userId === userId && d.unitId === unitId) ?? null
    },

    async setDraftTier(draftId: string, tier: ScaffoldTier): Promise<Draft> {
      const drafts = readJson<Draft[]>(storage, KEYS.drafts, [])
      const idx = drafts.findIndex(d => d.id === draftId)
      if (idx === -1) throw new Error(`draft not found: ${draftId}`)
      drafts[idx] = { ...drafts[idx], tier, updatedAt: now() }
      writeJson(storage, KEYS.drafts, drafts)
      return drafts[idx]
    },

    async upsertDraftSection(
      draft: Draft,
      section: SectionKey,
      content: string,
    ): Promise<DraftVersion> {
      const drafts = readJson<Draft[]>(storage, KEYS.drafts, [])
      const idx = drafts.findIndex(d => d.id === draft.id)
      const target = idx === -1 ? draft : drafts[idx]

      // 内容未变化则不追加新版本，返回最新一条
      const versions = readJson<DraftVersion[]>(storage, KEYS.versions, [])
      const sectionVersions = versions
        .filter(v => v.draftId === draft.id && v.section === section)
        .sort((a, b) => b.version - a.version)
      const latest = sectionVersions[0]
      if (latest && latest.content === content && target.sections[section] === content) {
        return latest
      }

      const nextVersion = (latest?.version ?? 0) + 1
      const record: DraftVersion = {
        id: uid('ver'),
        draftId: draft.id,
        section,
        version: nextVersion,
        content,
        createdAt: now(),
      }
      versions.push(record)
      writeJson(storage, KEYS.versions, versions)

      const updated: Draft = {
        ...target,
        sections: { ...target.sections, [section]: content },
        updatedAt: now(),
      }
      if (idx === -1) {
        drafts.push(updated)
      } else {
        drafts[idx] = updated
      }
      writeJson(storage, KEYS.drafts, drafts)
      return record
    },

    async listVersions(draftId: string, section: SectionKey): Promise<DraftVersion[]> {
      const versions = readJson<DraftVersion[]>(storage, KEYS.versions, [])
      return versions
        .filter(v => v.draftId === draftId && v.section === section)
        .sort((a, b) => b.version - a.version)
    },

    async getTags(draftId: string): Promise<LearningTag[]> {
      const tags = readJson<LearningTag[]>(storage, KEYS.tags, [])
      return tags.filter(t => t.draftId === draftId)
    },

    async upsertTags(draftId: string, labels: string[]): Promise<void> {
      const tags = readJson<LearningTag[]>(storage, KEYS.tags, [])
      const kept = tags.filter(t => t.draftId !== draftId)
      const next: LearningTag[] = labels.map(label => ({
        id: uid('tag'),
        draftId,
        label,
        createdAt: now(),
      }))
      writeJson(storage, KEYS.tags, [...kept, ...next])
    },
  }
}
