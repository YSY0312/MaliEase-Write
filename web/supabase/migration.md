# 从本地 mock 迁移到真实 Supabase

切片一默认走 `localStorage` mock（key 前缀 `maliease:`）。当你准备好接入真实 Supabase 时，按以下步骤迁移。

## 1. 准备 Supabase 项目
1. 在 [supabase.com](https://supabase.com) 新建项目。
2. 打开 **SQL Editor**，整段粘贴并执行 `web/supabase/schema.sql`（建表 + 索引 + updated_at 触发器 + RLS）。
3. 打开 **Project Settings → API**，复制：
   - **Project URL** → 填入 `VITE_SUPABASE_URL`
   - **anon public** key（长 JWT 字符串）→ 填入 `VITE_SUPABASE_ANON_KEY`
   - ⚠️ 不要用 `service_role` key（会绕过 RLS，泄露到前端）；也不要用 `sb_publishable_*` 格式的 key（那不是前端 anon key）。

## 2. 切换前端到真实库
在 `web/` 下：
```bash
cp .env.example .env.local
# 编辑 .env.local，填入上面两项
npm run dev
```
`src/lib/db.ts` 检测到两个 env 变量齐全即自动切换到真实 client；留空则继续走 mock。

## 3. 启用 Auth（否则 RLS 会拦截读写）
`schema.sql` 的 RLS 策略基于 `auth.uid()`。切片一尚未接入登录，真实读写会被策略拒绝。下一切片会接入 Supabase Auth；在此之前：
- 演示仍用 mock（env 留空）；或
- 临时在 SQL Editor 把相关 policy 改为 `using (true)`（仅限本地调试，**上线前必须恢复**为按 `auth.uid()` 隔离）。

## 4. 迁移 mock 已有数据（可选）
mock 数据存在浏览器 `localStorage`，键为 `maliease:drafts` / `maliease:versions` / `maliease:tags`。一次性导入步骤：

1. 在浏览器打开演示页，按 F12 → Console，粘贴并执行：
   ```js
   copy(JSON.stringify({
     drafts: JSON.parse(localStorage.getItem('maliease:drafts') || '[]'),
     versions: JSON.parse(localStorage.getItem('maliease:versions') || '[]'),
     tags: JSON.parse(localStorage.getItem('maliease:tags') || '[]'),
   }))
   ```
   数据已复制到剪贴板。
2. 在 Supabase **SQL Editor** 用 `insert into drafts ...` / `draft_versions ...` / `learning_tags ...` 批量插入（字段需把前端的 `userId`/`unitId`/`draftId` 映射为 `user_id`/`unit_id`/`draft_id`，`id` 若为前端生成的字符串需转 uuid 或改为 `text`）。
3. 迁移完成且确认线上数据正确后，可在 Console 执行 `localStorage.clear()` 清掉本地 mock 数据，避免双份割裂。

> 注：切片一前端生成的 `id` 是字符串（如 `draft_xxx`），而 `schema.sql` 中 `id` 为 `uuid`。迁移时建议让 Supabase 重新生成 uuid（用 `default gen_random_uuid()`），前端导入时不带 `id` 字段；外键 `draft_id` 需相应重映射。下一切片接入 Auth 时会提供更顺滑的自动迁移工具。
