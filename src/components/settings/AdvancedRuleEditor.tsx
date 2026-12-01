import { GameFilter } from '../filter/GameFilter'
import { TypeFilter } from '../filter/TypeFilter'
import {
  createRule,
  toChipState,
  withKindConditions,
  type AdvancedRule,
  type RuleOperator,
} from '../../lib/advanced-filter'

interface AdvancedRuleEditorProps {
  rules: AdvancedRule[]
  onChangeRules: (rules: AdvancedRule[]) => void
  availableTypes: string[]
}

const OPERATORS: { value: RuleOperator; label: string }[] = [
  { value: 'and', label: '且' },
  { value: 'or', label: '或' },
]

/** 高级筛选规则编辑：每条规则一棵卡片，词条沿用普通筛选的三态按钮 */
export function AdvancedRuleEditor({
  rules,
  onChangeRules,
  availableTypes,
}: AdvancedRuleEditorProps) {
  const update = (id: string, next: AdvancedRule) => {
    onChangeRules(rules.map((r) => (r.id === id ? next : r)))
  }

  return (
    <div className="space-y-3">
      {rules.map((rule, i) => (
        <div
          key={rule.id}
          className="rounded-lg border p-3"
          style={{ borderColor: 'var(--border-color)' }}
        >
          <div className="mb-2 flex items-center gap-2">
            <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              规则 {i + 1}
            </span>
            <div
              className="flex items-center overflow-hidden rounded-md border"
              style={{ borderColor: 'var(--border-color)' }}
            >
              {OPERATORS.map((op) => {
                const active = rule.operator === op.value
                return (
                  <button
                    key={op.value}
                    onClick={() => update(rule.id, { ...rule, operator: op.value })}
                    aria-pressed={active}
                    className="px-2.5 py-0.5 text-xs max-md:min-h-9"
                    style={{
                      backgroundColor: active ? 'var(--bg-hover)' : 'transparent',
                      color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                    }}
                  >
                    {op.label}
                  </button>
                )
              })}
            </div>
            <div className="flex-1" />
            <button
              onClick={() => onChangeRules(rules.filter((r) => r.id !== rule.id))}
              aria-label={`删除规则 ${i + 1}`}
              className="text-xs max-md:min-h-9"
              style={{ color: 'var(--text-muted)' }}
            >
              删除
            </button>
          </div>

          <div className="space-y-1.5">
            <GameFilter
              state={toChipState(rule, 'game')}
              onChange={(s) => update(rule.id, withKindConditions(rule, 'game', s))}
            />
            <TypeFilter
              availableTypes={availableTypes}
              state={toChipState(rule, 'type')}
              onChange={(s) => update(rule.id, withKindConditions(rule, 'type', s))}
            />
          </div>
        </div>
      ))}

      <button
        onClick={() => onChangeRules([...rules, createRule()])}
        className="w-full rounded-lg border px-3 py-2 text-sm max-md:min-h-11"
        style={{ borderColor: 'var(--border-color)', color: 'var(--text-secondary)' }}
      >
        + 添加规则
      </button>
      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
        词条点一次包含、两次排除、三次取消；规则内按「且 / 或」组合，多条规则取并集。
      </p>
    </div>
  )
}
