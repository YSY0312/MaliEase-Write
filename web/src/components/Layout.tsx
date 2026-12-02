import { Outlet, Link } from 'react-router-dom'

/**
 * 全局布局：柔和顶栏（品牌 + 演示学生身份）+ 内容区。
 * 简约学生向，无花哨动画。
 */
export default function Layout() {
  return (
    <div className="min-h-full bg-cream-50">
      <header className="bg-white border-b border-cream-200">
        <div className="mx-auto max-w-5xl px-5 py-4 flex items-center justify-between">
          <Link to="/student/units" className="flex items-center gap-2">
            <span className="inline-grid place-items-center w-9 h-9 rounded-xl bg-brand-500 text-white text-lg font-bold">
              良
            </span>
            <div className="leading-tight">
              <div className="font-bold text-ink text-lg">马良轻松写</div>
              <div className="text-xs text-muted">小学作文支架 · 演示版</div>
            </div>
          </Link>
          <div className="flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1.5 text-sm text-brand-700">
            <span className="inline-grid place-items-center w-6 h-6 rounded-full bg-brand-200 text-brand-800 text-xs font-bold">
              马
            </span>
            <span className="font-medium">马良</span>
            <span className="text-brand-500">· 六年级</span>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-7">
        <Outlet />
      </main>
    </div>
  )
}
