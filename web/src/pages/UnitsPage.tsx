import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { db } from '../lib/db'
import type { Unit } from '../lib/types'

export default function UnitsPage() {
  const [units, setUnits] = useState<Unit[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    db.getUnits()
      .then(list => {
        if (active) {
          setUnits(list)
          setLoading(false)
        }
      })
      .catch(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-ink">我的习作单元</h1>
        <p className="text-sm text-muted mt-1">六年级上册 · 选择一个单元开始写作</p>
      </div>

      {loading ? (
        <div className="text-muted py-10">加载中…</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {units.map(u => {
            const locked = u.status === 'locked'
            const card = (
              <div
                className={
                  'rounded-2xl border p-5 shadow-soft h-full ' +
                  (locked
                    ? 'bg-cream-100 border-cream-200 opacity-70'
                    : 'bg-white border-brand-200 hover:border-brand-400')
                }
              >
                <div className="flex items-start justify-between">
                  <span className="text-xs font-medium text-muted">第 {u.no} 单元</span>
                  {u.status === 'current' ? (
                    <span className="text-xs bg-brand-500 text-white px-2 py-0.5 rounded-full">当前单元</span>
                  ) : u.status === 'unlocked' ? (
                    <span className="text-xs bg-brand-50 text-brand-600 border border-brand-200 px-2 py-0.5 rounded-full">可练习</span>
                  ) : (
                    <span className="text-xs text-muted">未解锁</span>
                  )}
                </div>
                <h2 className="text-lg font-bold text-ink mt-2">{u.title}</h2>
                <p className="text-sm text-muted mt-1">{u.type}</p>
                {!locked && <div className="mt-3 text-sm text-brand-600 font-medium">开始写作 →</div>}
              </div>
            )
            return locked ? (
              <div key={u.id}>{card}</div>
            ) : (
              <Link key={u.id} to={`/student/units/${u.id}`} className="block">
                {card}
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
