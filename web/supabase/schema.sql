-- =====================================================================
-- MaliEase Write · 建表 + 索引 + updated_at 触发器 + RLS 策略
-- 用法：在 Supabase 项目的 SQL Editor 中整段粘贴执行。
-- 说明：切片一演示默认走 localStorage mock；接入真实库时先执行本脚本，
--       再在 .env.local 配置 VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY。
--       RLS 按 auth.uid() 隔离，因此真实读写需先启用 Supabase Auth（下一切片）。
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- 通用 updated_at 触发器 ----------
create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- ---------- 档案（学生/教师/家长） ----------
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  grade text not null default '',
  role text not null default 'student',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- 单元习作（静态种子，切片一由前端内置数据提供） ----------
create table if not exists public.units (
  id text primary key,
  no text not null,
  title text not null,
  type text not null,
  grade text not null,
  status text not null default 'locked'
);

-- ---------- 支架模板（单元 × 档位 × 模块 的提示文本，静态种子） ----------
create table if not exists public.scaffold_templates (
  id uuid primary key default gen_random_uuid(),
  unit_id text not null references public.units(id) on delete cascade,
  tier text not null check (tier in ('basic','advanced','weak')),
  section text not null check (section in ('tip','start','body1','body2','end')),
  text text not null,
  unique (unit_id, tier, section)
);

-- ---------- 草稿（学生某单元的写作内容，与档位解耦） ----------
create table if not exists public.drafts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  unit_id text not null references public.units(id) on delete cascade,
  tier text not null default 'basic' check (tier in ('basic','advanced','weak')),
  sections jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, unit_id)
);
create index if not exists idx_drafts_user on public.drafts(user_id);

-- ---------- 版本留痕（按模块独立，用于思考过程可视化） ----------
create table if not exists public.draft_versions (
  id uuid primary key default gen_random_uuid(),
  draft_id uuid not null references public.drafts(id) on delete cascade,
  section text not null check (section in ('tip','start','body1','body2','end')),
  version int not null,
  content text not null,
  created_at timestamptz not null default now(),
  unique (draft_id, section, version)
);
create index if not exists idx_versions_draft_section on public.draft_versions(draft_id, section);

-- ---------- 学情标签（规则生成，不打分） ----------
create table if not exists public.learning_tags (
  id uuid primary key default gen_random_uuid(),
  draft_id uuid not null references public.drafts(id) on delete cascade,
  label text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_tags_draft on public.learning_tags(draft_id);

-- ---------- 教师设置：是否向家长开放过程记录（核心规则 #5，预留） ----------
create table if not exists public.teacher_settings (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  process_visible_to_parent boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (teacher_id)
);

-- ---------- updated_at 触发器挂载 ----------
drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at before update on public.profiles
  for each row execute function set_updated_at();

drop trigger if exists trg_drafts_updated_at on public.drafts;
create trigger trg_drafts_updated_at before update on public.drafts
  for each row execute function set_updated_at();

drop trigger if exists trg_teacher_settings_updated_at on public.teacher_settings;
create trigger trg_teacher_settings_updated_at before update on public.teacher_settings
  for each row execute function set_updated_at();

-- =====================================================================
-- RLS：按 auth.uid() 隔离；单元/支架模板对登录用户可读
-- =====================================================================
alter table public.profiles enable row level security;
alter table public.units enable row level security;
alter table public.scaffold_templates enable row level security;
alter table public.drafts enable row level security;
alter table public.draft_versions enable row level security;
alter table public.learning_tags enable row level security;
alter table public.teacher_settings enable row level security;

-- profiles：只能读写自己
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id);
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles for insert with check (auth.uid() = id);

-- units / scaffold_templates：登录用户可读（静态内容）
drop policy if exists "units_read_authed" on public.units;
create policy "units_read_authed" on public.units for select to authenticated using (true);
drop policy if exists "scaffold_read_authed" on public.scaffold_templates;
create policy "scaffold_read_authed" on public.scaffold_templates for select to authenticated using (true);

-- drafts：本人全部操作
drop policy if exists "drafts_own_all" on public.drafts;
create policy "drafts_own_all" on public.drafts for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- draft_versions：只能操作本人草稿的版本
drop policy if exists "versions_own_draft" on public.draft_versions;
create policy "versions_own_draft" on public.draft_versions for all
  using (draft_id in (select id from public.drafts where user_id = auth.uid()))
  with check (draft_id in (select id from public.drafts where user_id = auth.uid()));

-- learning_tags：只能操作本人草稿的标签
drop policy if exists "tags_own_draft" on public.learning_tags;
create policy "tags_own_draft" on public.learning_tags for all
  using (draft_id in (select id from public.drafts where user_id = auth.uid()))
  with check (draft_id in (select id from public.drafts where user_id = auth.uid()));

-- teacher_settings：教师本人
drop policy if exists "teacher_settings_own" on public.teacher_settings;
create policy "teacher_settings_own" on public.teacher_settings for all using (auth.uid() = teacher_id) with check (auth.uid() = teacher_id);
