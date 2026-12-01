import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { EventDetail } from './EventDetail'
import type { GameEvent } from '../../types/events'

const NORMAL: GameEvent = {
  id: 'normal',
  game: 'genshin-impact',
  title: '普通活动',
  type: '常规活动',
  start_date: '2026-11-01',
  end_date: '2026-12-10',
}

const SOON: GameEvent = {
  id: 'soon',
  game: 'genshin-impact',
  title: '即将结束活动',
  type: '常规活动',
  start_date: '2026-11-01',
  end_date: '2026-12-02',
}

function renderDetail() {
  render(
    <EventDetail
      events={[NORMAL, SOON]}
      date="2026-12-01"
      endingSoonEventIds={new Set([SOON.id])}
      today="2026-12-01"
      onClose={() => {}}
    />,
  )
}

describe('EventDetail 即将结束', () => {
  it('即将结束的活动排在前面，其余保持原顺序', () => {
    renderDetail()
    const headings = screen.getAllByRole('heading', { level: 4 })
    expect(headings[0].textContent).toContain('即将结束活动')
    expect(headings[1].textContent).toContain('普通活动')
  })

  it('显示感叹号徽标和剩余天数（读屏文案）', () => {
    renderDetail()
    const heading = screen.getByText('即将结束活动').closest('h4')!
    expect(heading.querySelector('svg')).not.toBeNull()
    expect(within(heading).getByText('（还剩 1 天）')).toBeTruthy()
  })

  it('所有活动都显示剩余天数', () => {
    renderDetail()
    expect(screen.getByText('· 还剩 9 天')).toBeTruthy()
    expect(screen.getByText('· 还剩 1 天')).toBeTruthy()
  })
})
