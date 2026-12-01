import type { GameEvent } from '../types/events'

export type FilterKind = 'game' | 'type'
export type RuleOperator = 'and' | 'or'

/** 一个词条：某个游戏/类型，negated=true 表示取否（排除） */
export interface AdvancedCondition {
  kind: FilterKind
  value: string
  negated: boolean
}

/** 一条规则：conditions 之间按 operator 组合 */
export interface AdvancedRule {
  id: string
  operator: RuleOperator
  conditions: AdvancedCondition[]
}

export function createRule(): AdvancedRule {
  return {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    operator: 'and',
    conditions: [],
  }
}

/** 词条是否命中：排除项取反 */
function conditionMatches(event: GameEvent, c: AdvancedCondition): boolean {
  const hit = c.kind === 'game' ? event.game === c.value : event.type === c.value
  return c.negated ? !hit : hit
}

/** 单条规则：且 = 全部命中，或 = 任一命中；空规则不匹配任何活动 */
export function ruleMatches(event: GameEvent, rule: AdvancedRule): boolean {
  if (rule.conditions.length === 0) return false
  const results = rule.conditions.map((c) => conditionMatches(event, c))
  return rule.operator === 'and' ? results.every(Boolean) : results.some(Boolean)
}

/** 多条规则取并集；没有有效规则时视为不筛选（全部通过） */
export function matchesAdvancedFilter(event: GameEvent, rules: AdvancedRule[]): boolean {
  const active = rules.filter((r) => r.conditions.length > 0)
  if (active.length === 0) return true
  return active.some((rule) => ruleMatches(event, rule))
}

/** 规则里某一类（游戏/类型）的词条 → 现有三态筛选组件的 state */
export function toChipState(
  rule: AdvancedRule,
  kind: FilterKind,
): Record<string, 'include' | 'exclude'> {
  const state: Record<string, 'include' | 'exclude'> = {}
  for (const c of rule.conditions) {
    if (c.kind === kind) state[c.value] = c.negated ? 'exclude' : 'include'
  }
  return state
}

/** 把三态筛选组件回传的 state 写回规则，只替换该类词条 */
export function withKindConditions(
  rule: AdvancedRule,
  kind: FilterKind,
  state: Record<string, 'include' | 'exclude'>,
): AdvancedRule {
  const others = rule.conditions.filter((c) => c.kind !== kind)
  const next: AdvancedCondition[] = Object.entries(state).map(([value, mode]) => ({
    kind,
    value,
    negated: mode === 'exclude',
  }))
  // 摘要里固定「游戏在前、类型在后」，与点击顺序无关
  const conditions = [...others, ...next].sort(
    (a, b) => (a.kind === 'game' ? 0 : 1) - (b.kind === 'game' ? 0 : 1),
  )
  return { ...rule, conditions }
}

/** 规则摘要，如「原神 且 非卡池」 */
export function describeRule(
  rule: AdvancedRule,
  gameName: (id: string) => string,
): string {
  if (rule.conditions.length === 0) return '（空规则）'
  const sep = rule.operator === 'and' ? ' 且 ' : ' 或 '
  return rule.conditions
    .map((c) => {
      const name = c.kind === 'game' ? gameName(c.value) : c.value
      return c.negated ? `非${name}` : name
    })
    .join(sep)
}
