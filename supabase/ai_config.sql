-- MaliEase Write · AI 配置持久化（服务端持有，前端不可见）
-- 在 Supabase 项目的 SQL Editor 中执行本文件。
--
-- 安全模型：
--   * api_key 与 teacher_password_hash 仅允许 service_role 读写（RLS 默认拒绝 anon）。
--   * 前端浏览器永远拿不到这两列；所有读写经自建 Node 后端（service_role）中转。
--   * 不要把 service_role key 放进前端或 git；它只存在于 FunctionWeb 运行时环境变量。

create table if not exists public.ai_config (
  id                   int primary key default 1,
  base_url             text,
  model                text,
  api_key              text,
  vision_model         text,
  enabled              boolean not null default false,
  teacher_password_hash text,
  updated_at           timestamptz not null default now(),
  constraint ai_config_single_row check (id = 1)
);

-- updated_at 自动刷新
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_ai_config_updated_at on public.ai_config;
create trigger trg_ai_config_updated_at
  before update on public.ai_config
  for each row execute function public.set_updated_at();

-- 启用行级安全；不为 anon/authenticated 创建任何策略 => 默认全部拒绝。
-- service_role 自动 bypass RLS，后端可用它读写。
alter table public.ai_config enable row level security;

-- （可选）确保没有遗留的宽松策略
drop policy if exists "anon read ai_config" on public.ai_config;
drop policy if exists "anon write ai_config" on public.ai_config;

-- 验证：执行后用 anon key 调 REST 应返回空或 403：
--   curl "<SUPABASE_URL>/rest/v1/ai_config" -H "apikey: <ANON_KEY>"
