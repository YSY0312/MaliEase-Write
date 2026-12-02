import { TIER_LABELS, TIER_HINTS } from '../lib/types'
import type { ScaffoldTier } from '../lib/types'

const TIERS: ScaffoldTier[] = ['basic', 'advanced', 'weak']

interface TierSwitcherProps {
  current: ScaffoldTier
  onChange: (tier: ScaffoldTier) => void
  disabled?: boolean
}

/**
 * 三档支架切换器：基础 / 进阶 / 弱化，一键切换。
 * 只改变显示的提示形态，不触碰已存内容（内容与档位解耦）。
 */
export default function TierSwitcher({ current, onChange, disabled }: TierSwitcherProps) {
  return (
    <div className="rounded-2xl bg-white border border-cream-200 p-4 shadow-soft">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-sm text-muted mr-1">支架档位</span>
        {TIERS.map(tier => {
          const active = tier === current
          return (
            <button
              key={tier}
              type="button"
              disabled={disabled}
              onClick={() => onChange(tier)}
              className={
                'px-4 py-2 rounded-xl text-sm font-medium border ' +
                (active
                  ? 'bg-brand-500 text-white border-brand-500 shadow-soft'
                  : 'bg-cream-50 text-ink border-cream-200 hover:border-brand-300 hover:bg-brand-50') +
                (disabled ? ' opacity-50 cursor-not-allowed' : ' cursor-pointer')
              }
            >
              {TIER_LABELS[tier]}
            </button>
          )
        })}
      </div>
      <p className="mt-2 text-sm text-muted">{TIER_HINTS[current]}</p>
    </div>
  )
}
