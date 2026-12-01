import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { CalendarGrid } from './CalendarGrid'
import type { CalendarDay } from '../../lib/date-utils'
import type { GameEvent } from '../../types/events'

const DATES = [
  '2026-11-30', '2026-12-01', '2026-12-02',
  '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06',
]

const WEEK: CalendarDay[] = DATES.map((date, i) => ({
  date,
  day: Number(date.slice(-2)),
  isCurrentMonth: true,
  isToday: i === 1,
}))

const EVENT: GameEvent = {
  id: 'gi-test',
  game: 'genshin-impact',
  title: '活动 A',
  type: '常规活动',
  start_date: '2026-11-30',
  end_date: '2026-12-02',
}

function renderGrid(
  events: GameEvent[] = [EVENT],
  endingSoonEventIds?: Set<string>,
  today = '2026-12-01',
) {
  return render(
    <CalendarGrid
      weeks={[WEEK]}
      events={events}
      selectedDate={null}
      endingSoonEventIds={endingSoonEventIds}
      today={today}
      onSelectDate={() => {}}
    />,
  )
}

function badgeOf(labelPart: string): HTMLElement | null {
  return document.querySelector(
    `button[aria-label*="${labelPart}"] span[aria-hidden="true"]`,
  ) as HTMLElement | null
}

describe('CalendarGrid 即将结束标记', () => {
  it('开启时在可访问名称后追加剩余天数', () => {
    renderGrid([EVENT], new Set([EVENT.id]))
    expect(screen.getByRole('button', { name: '活动 A（还剩 1 天）' })).toBeTruthy()
  })

  it('末端显示徽标图标', () => {
    renderGrid([EVENT], new Set([EVENT.id]))
    expect(badgeOf('还剩')?.querySelector('svg')).not.toBeNull()
  })

  it('今天结束时可访问名称写「今天结束」', () => {
    const ev: GameEvent = { ...EVENT, id: 'gi-today', end_date: '2026-12-01' }
    renderGrid([ev], new Set([ev.id]), '2026-12-01')
    expect(screen.getByRole('button', { name: '活动 A（今天结束）' })).toBeTruthy()
    expect(badgeOf('今天结束')?.querySelector('svg')).not.toBeNull()
  })

  it('未开启时保持原标题', () => {
    renderGrid()
    expect(screen.getByRole('button', { name: '活动 A' })).toBeTruthy()
  })
})
