import { GAME_META } from '../../types/events'
import { describeRule, type AdvancedRule } from '../../lib/advanced-filter'
import { CompletionFilter } from './CompletionFilter'

interface AdvancedFilterBarProps {
  rules: AdvancedRule[]
  completionSelected: ('incomplete' | 'complete')[]
  onChangeCompletion: (selected: ('incomplete' | 'complete')[]) => void
  onEdit: () => void
}

/** 高级筛选开启后替代普通筛选栏的摘要条 */
export function AdvancedFilterBar({
  rules,
  completionSelected,
  onChangeCompletion,
  onEdit,
}: AdvancedFilterBarProps) {
  const active = rules
    .map((rule, i) => ({ rule, index: i }))
    .filter(({ rule }) => rule.conditions.length > 0)

  return (
    <div
      className="flex flex-wrap items-center gap-2 border-b px-3 py-2 md:flex-nowrap md:px-6"
      style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <span className="shrink-0 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
          高级筛选
        </span>

        <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto">
          {active.length === 0 ? (
            <span className="shrink-0 text-xs" style={{ color: 'var(--text-muted)' }}>
              无生效规则，显示全部
            </span>
          ) : (
            active.map(({ rule, index }) => (
              <span
                key={rule.id}
                className="shrink-0 rounded-full border px-2 py-0.5 text-xs"
                style={{
                  borderColor: 'var(--border-color)',
                  color: 'var(--text-secondary)',
                }}
              >
                规则 {index + 1}：{describeRule(rule, (id) => GAME_META[id as keyof typeof GAME_META]?.name ?? id)}
              </span>
            ))
          )}
        </div>

        <CompletionFilter selected={completionSelected} onChange={onChangeCompletion} />
      </div>

      <button
        onClick={onEdit}
        className="ml-auto shrink-0 rounded-md border px-2.5 py-1 text-xs max-md:min-h-9"
        style={{ borderColor: 'var(--border-color)', color: 'var(--text-secondary)' }}
      >
        编辑
      </button>
    </div>
  )
}
