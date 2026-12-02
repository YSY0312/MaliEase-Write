import { createClient, type SupabaseClient } from '@supabase/supabase-js'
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
 * 真实 Supabase 客户端。
 * 切片一说明：
 * - 单元与支架为静态内容，仍读本地（与 mock 一致），后续可迁移到 units / scaffold_templates 表；
 * - 用户生成数据（草稿 / 版本 / 标签）读写 Supabase；
 * - RLS 策略按 auth.uid() 隔离，因此真实路径需先在 Supabase 启用 Auth（下一切片），
 *   未启用前请保持 env 为空走 mock 演示。
 */

type Row = Record<string, unknown>

function mapDraft(row: Row): Draft {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    unitId: String(row.unit_id),
    tier: row.tier as ScaffoldTier,
    sections: (row.sections as Partial<Record<SectionKey, string>>) ?? {},
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  }
}

function mapVersion(row: Row): DraftVersion {
  return {
    id: String(row.id),
    draftId: String(row.draft_id),
    section: row.section as SectionKey,
    version: Number(row.version),
    content: String(row.content ?? ''),
    createdAt: String(row.created_at),
  }
}

function mapTag(row: Row): LearningTag {
  return {
    id: String(row.id),
    draftId: String(row.draft_id),
    label: String(row.label),
    createdAt: String(row.created_at),
  }
}

function nowIso(): string {
  return new Date().toISOString()
}

export function createSupabaseClient(url: string, anonKey: string): DataClient {
  const supabase: SupabaseClient = createClient(url, anonKey)
  // 切片一未接入 Auth，沿用演示学生 id；接入 Auth 后改为 auth.getUser()
  const userId = DEMO_USER.id

  return {
    async getCurrentUser(): Promise<User> {
      const { data } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
      if (data) return data as unknown as User
      await supabase.from('profiles').insert(DEMO_USER)
      return DEMO_USER
    },

    async getUnits(): Promise<Unit[]> {
      return units
    },

    async getScaffold(unitId: string, tier: ScaffoldTier): Promise<UnitScaffold> {
      return getScaffold(unitId, tier)
    },

    async ensureDraft(uid: string, unitId: string, tier: ScaffoldTier): Promise<Draft> {
      const { data } = await supabase
        .from('drafts')
        .select('*')
        .eq('user_id', uid)
        .eq('unit_id', unitId)
        .maybeSingle()
      if (data) return mapDraft(data as Row)

      const { data: inserted, error } = await supabase
        .from('drafts')
        .insert({ user_id: uid, unit_id: unitId, tier, sections: {} })
        .select()
        .single()
      if (error) throw error
      return mapDraft(inserted as Row)
    },

    async getDraft(uid: string, unitId: string): Promise<Draft | null> {
      const { data } = await supabase
        .from('drafts')
        .select('*')
        .eq('user_id', uid)
        .eq('unit_id', unitId)
        .maybeSingle()
      return data ? mapDraft(data as Row) : null
    },

    async setDraftTier(draftId: string, tier: ScaffoldTier): Promise<Draft> {
      const { data, error } = await supabase
        .from('drafts')
        .update({ tier, updated_at: nowIso() })
        .eq('id', draftId)
        .select()
        .single()
      if (error) throw error
      return mapDraft(data as Row)
    },

    async upsertDraftSection(
      draft: Draft,
      section: SectionKey,
      content: string,
    ): Promise<DraftVersion> {
      // 取该模块最新版本，内容未变则不追加
      const { data: existing } = await supabase
        .from('draft_versions')
        .select('*')
        .eq('draft_id', draft.id)
        .eq('section', section)
        .order('version', { ascending: false })
        .limit(1)
        .maybeSingle()
      const latest = existing ? mapVersion(existing as Row) : null
      if (latest && latest.content === content) {
        return latest
      }
      const nextVersion = (latest?.version ?? 0) + 1

      const { error: vErr } = await supabase.from('draft_versions').insert({
        draft_id: draft.id,
        section,
        version: nextVersion,
        content,
      })
      if (vErr) throw vErr

      const sections = { ...draft.sections, [section]: content }
      const { error: dErr } = await supabase
        .from('drafts')
        .update({ sections, updated_at: nowIso() })
        .eq('id', draft.id)
      if (dErr) throw dErr

      return {
        id: `${draft.id}-${section}-${nextVersion}`,
        draftId: draft.id,
        section,
        version: nextVersion,
        content,
        createdAt: nowIso(),
      }
    },

    async listVersions(draftId: string, section: SectionKey): Promise<DraftVersion[]> {
      const { data } = await supabase
        .from('draft_versions')
        .select('*')
        .eq('draft_id', draftId)
        .eq('section', section)
        .order('version', { ascending: false })
      return (data ?? []).map(r => mapVersion(r as Row))
    },

    async getTags(draftId: string): Promise<LearningTag[]> {
      const { data } = await supabase.from('learning_tags').select('*').eq('draft_id', draftId)
      return (data ?? []).map(r => mapTag(r as Row))
    },

    async upsertTags(draftId: string, labels: string[]): Promise<void> {
      await supabase.from('learning_tags').delete().eq('draft_id', draftId)
      if (labels.length === 0) return
      const rows = labels.map(label => ({ draft_id: draftId, label }))
      const { error } = await supabase.from('learning_tags').insert(rows)
      if (error) throw error
    },
  }
}
