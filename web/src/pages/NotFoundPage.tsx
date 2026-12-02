import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return (
    <div className="py-16 text-center">
      <h1 className="text-xl font-bold text-ink">页面走丢了</h1>
      <p className="text-sm text-muted mt-2">你访问的页面不存在。</p>
      <Link
        to="/student/units"
        className="inline-block mt-4 px-4 py-2 rounded-xl bg-brand-500 text-white text-sm hover:bg-brand-600"
      >
        回到单元列表
      </Link>
    </div>
  )
}
