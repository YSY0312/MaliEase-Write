# MaliEase Write · 学生端（切片一）

小学 3–6 年级家校生协同作文支架平台（课题演示版）。本目录是 React + TypeScript + Vite + TailwindCSS 重建工程，本轮**默认用 localStorage 本地 mock 跑通**，优先交付学生端：

- 三档写作支架一键切换（基础填空式 / 进阶提问大框 / 弱化极简提示）
- 分模块独立保存 + 自动版本留痕（填写时间 / 修改版本 / 快照回看）
- 规则化学情标签（无分数、无等级、无星级）
- 数据层 mock ↔ 真实 Supabase 可切换

> 平台规则：**无 AI 一键成文**（仅预置引导提示）、**不打分**（仅过程性学情标签）。

## 环境要求

- Node.js **18+**
- npm（或 pnpm / yarn）

> 本仓库不提交 `node_modules`，首次运行需先安装依赖。

## 快速开始（本地 mock，零配置）

```bash
cd web
npm install
npm run dev
```

启动后浏览器访问：**http://localhost:5173**

默认 `.env` 为空 → 自动走 **localStorage 本地 mock**，无需任何后端即可演示。演示学生身份固定为「马良 · 六年级」，数据保存在浏览器本地（key 前缀 `maliease:`）。

## 演示路径

1. 打开 http://localhost:5173 → 自动进入「单元列表」（六年级上册 8 单元，第 1 单元「变形记」为当前解锁单元，其余锁定）。
2. 点击第 1 单元卡片 → 进入写作工作台。
3. **三档切换**：顶部切换「基础 / 进阶 / 弱化」，观察各模块提示形态即时变化；在某档填写内容后切到别档再切回，**已填内容不丢失**（草稿内容与档位解耦存储）。
4. **自动保存 + 版本留痕**：在「开头 / 中段一 / 中段二 / 结尾」任一模块输入，停顿约 800ms 自动保存；点击模块旁的「版本历史」可展开时间线，查看每次修改的版本号、时间与内容快照。
5. **刷新不丢**：刷新页面后，各模块当前内容与版本历史均恢复。
6. **学情标签**：页面顶部 chip 区随写作进度生成「已完成开头」「写作进行中」「反复打磨中（最高 N 稿）」「初稿已完成」等过程性标签——**全程无分数**。

## 切换到真实 Supabase

数据层通过统一 `DataClient` 接口访问；当环境变量齐全时自动切到真实 Supabase，否则回退 mock。切换只需 3 步：

1. **配置环境变量**：复制 `.env.example` 为 `.env.local`，填入两项：

   ```bash
   cp .env.example .env.local
   ```

   ```env
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGciOi...（你的 anon public key）
   ```

   > ⚠️ **key 类型务必正确**：`VITE_SUPABASE_ANON_KEY` 必须是 Supabase 项目 **Project Settings → API** 里的 **anon public key（JWT 格式，`eyJ...` 开头）**。切勿使用 `service_role` key（会绕过 RLS，且绝不能放进前端），也不要用 `sb_publishable_*` 格式的 key（前端读写会鉴权失败）。

2. **建表 + 权限**：在 Supabase 项目的 **SQL Editor** 中执行 [`supabase/schema.sql`](./supabase/schema.sql)。该脚本包含 7 张表的建表语句、外键 / 索引、`updated_at` 自动更新触发器，以及按 `user_id` 隔离的 **RLS 行级安全策略**。

3. **迁移本地 mock 数据（可选）**：如需把浏览器里已有的演示草稿 / 版本导入真实库，按 [`supabase/migration.md`](./supabase/migration.md) 操作。

完成后重启 `npm run dev`，即走真实 Supabase（`.env.local` 留空或删除则回退 mock）。

### 环境变量名（三处必须一致）

| 变量名 | 出现位置 |
| --- | --- |
| `VITE_SUPABASE_URL` | `.env.example` / `.env.local`、`src/lib/db.ts`、本 README |
| `VITE_SUPABASE_ANON_KEY` | `.env.example` / `.env.local`、`src/lib/db.ts`、本 README |

`.gitignore` 已排除 `.env` / `.env.*`（保留 `.env.example`），真实密钥不会被提交。

## 技术栈

- React 18 + TypeScript + Vite 5
- TailwindCSS v3（柔和米白绿配色、无花哨动画）
- react-router-dom v6（路由）
- @supabase/supabase-js v2（真实后端，未配置时不加载）
- mock 仅用浏览器原生 localStorage（无额外依赖）

## 目录结构

```
web/
├── index.html
├── package.json
├── vite.config.ts / tsconfig.json / tailwind.config.js / postcss.config.js
├── .env.example            # Supabase 环境变量占位（留空走 mock）
├── .gitignore              # 已排除 .env* 与 node_modules
├── supabase/
│   ├── schema.sql          # 建表 + 外键 + 索引 + updated_at 触发器 + RLS
│   └── migration.md        # mock → 真实库迁移说明
└── src/
    ├── main.tsx / App.tsx / index.css
    ├── components/         # TierSwitcher / ModuleEditor / WritingSection / VersionTimeline / TagChips / Layout
    ├── pages/              # UnitsPage / WritingPage / NotFoundPage
    ├── data/               # units.ts（8 单元）/ scaffolds.ts（8×3×5 三档支架）
    └── lib/                # types.ts / db.ts / mockClient.ts / supabaseClient.ts / tags.ts
```
