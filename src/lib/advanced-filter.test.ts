import { describe, it, expect } from 'vitest'
import type { GameEvent } from '../types/events'
import {
  describeRule,
  matchesAdvancedFilter,
  toChipState,
  withKindConditions,
  type AdvancedCondition,
  type AdvancedRule,
  type RuleOperator,
} from './advanced-filter'

function ev(game: GameEvent['game'], type: string): GameEvent {
  return { id: `${game}-${type}`, game, title: 't', type, start_date: '2026-01-01', end_date: '2026-01-02' }
}

function rule(operator: RuleOperator, conditions: AdvancedCondition[]): AdvancedRule {
  return { id: 'r', operator, conditions }
}

const g = (value: string, negated = false): AdvancedCondition => ({ kind: 'game', value, negated })
const t = (value: string, negated = false): AdvancedCondition => ({ kind: 'type', value, negated })

describe('matchesAdvancedFilter', () => {
  it('且：全部词条命中', () => {
    const r = rule('and', [g('genshin-impact'), t('卡池')])
    expect(matchesAdvancedFilter(ev('genshin-impact', '卡池'), [r])).toBe(true)
    expect(matchesAdvancedFilter(ev('genshin-impact', '常规活动'), [r])).toBe(false)
    expect(matchesAdvancedFilter(ev('honkai-star-rail', '卡池'), [r])).toBe(false)
  })

  it('或：任一命中', () => {
    const r = rule('or', [g('genshin-impact'), g('honkai-star-rail')])
    expect(matchesAdvancedFilter(ev('genshin-impact', '常规活动'), [r])).toBe(true)
    expect(matchesAdvancedFilter(ev('honkai-star-rail', '常规活动'), [r])).toBe(true)
    expect(matchesAdvancedFilter(ev('zenless-zone-zero', '常规活动'), [r])).toBe(false)
  })

  it('排除词条：对游戏/类型取否', () => {
    const r = rule('and', [g('genshin-impact', true)])
    expect(matchesAdvancedFilter(ev('genshin-impact', '卡池'), [r])).toBe(false)
    expect(matchesAdvancedFilter(ev('honkai-star-rail', '卡池'), [r])).toBe(true)
  })

  it('多条规则取并集', () => {
    const r1 = rule('and', [g('genshin-impact')])
    const r2 = rule('and', [t('卡池')])
    expect(matchesAdvancedFilter(ev('genshin-impact', '常规活动'), [r1, r2])).toBe(true)
    expect(matchesAdvancedFilter(ev('honkai-star-rail', '卡池'), [r1, r2])).toBe(true)
    expect(matchesAdvancedFilter(ev('honkai-star-rail', '常规活动'), [r1, r2])).toBe(false)
  })

  it('没有规则或全是空规则时不筛选', () => {
    expect(matchesAdvancedFilter(ev('genshin-impact', '卡池'), [])).toBe(true)
    expect(matchesAdvancedFilter(ev('genshin-impact', '卡池'), [rule('and', [])])).toBe(true)
  })

  it('空规则不参与并集', () => {
    const empty = rule('and', [])
    const onlyRail = rule('and', [g('honkai-star-rail')])
    expect(matchesAdvancedFilter(ev('genshin-impact', '卡池'), [empty, onlyRail])).toBe(false)
  })
})

describe('规则摘要与词条互转', () => {
  it('摘要带且/或与否定', () => {
    const r = rule('and', [g('genshin-impact'), t('卡池', true)])
    expect(describeRule(r, () => '原神')).toBe('原神 且 非卡池')
  })

  it('chip state 往返不丢词条', () => {
    const r = rule('and', [g('genshin-impact'), t('卡池', true)])
    const games = toChipState(r, 'game')
    expect(games).toEqual({ 'genshin-impact': 'include' })
    const next = withKindConditions(r, 'game', { 'honkai-star-rail': 'exclude' })
    expect(next.conditions).toEqual([
      g('honkai-star-rail', true),
      t('卡池', true),
    ])
  })
})
