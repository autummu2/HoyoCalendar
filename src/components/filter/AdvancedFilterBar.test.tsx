import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { AdvancedFilterBar } from './AdvancedFilterBar'
import type { AdvancedRule } from '../../lib/advanced-filter'

const RULES: AdvancedRule[] = [
  {
    id: 'a',
    operator: 'and',
    conditions: [
      { kind: 'game', value: 'genshin-impact', negated: false },
      { kind: 'type', value: '卡池', negated: false },
    ],
  },
  {
    id: 'b',
    operator: 'or',
    conditions: [{ kind: 'game', value: 'honkai-star-rail', negated: true }],
  },
]

function renderBar(overrides: Partial<{
  rules: AdvancedRule[]
  completionSelected: ('incomplete' | 'complete')[]
  onChangeCompletion: (s: ('incomplete' | 'complete')[]) => void
  onEdit: () => void
}> = {}) {
  const props = {
    rules: RULES,
    completionSelected: [] as ('incomplete' | 'complete')[],
    onChangeCompletion: () => {},
    onEdit: () => {},
    ...overrides,
  }
  return render(<AdvancedFilterBar {...props} />)
}

describe('AdvancedFilterBar', () => {
  it('显示规则摘要', () => {
    renderBar()
    expect(screen.getByText(/规则 1：原神 且 卡池/)).toBeTruthy()
    expect(screen.getByText(/规则 2：非崩坏：星穹铁道/)).toBeTruthy()
  })

  it('没有生效规则时提示显示全部', () => {
    renderBar({ rules: [] })
    expect(screen.getByText('无生效规则，显示全部')).toBeTruthy()
  })

  it('完成状态筛选保留在条形栏并可切换', () => {
    const onChangeCompletion = vi.fn()
    renderBar({ completionSelected: ['incomplete'], onChangeCompletion })
    fireEvent.click(screen.getByRole('button', { name: '已完成' }))
    expect(onChangeCompletion).toHaveBeenCalledWith(['incomplete', 'complete'])
  })

  it('编辑按钮回传回调', () => {
    const onEdit = vi.fn()
    renderBar({ onEdit })
    fireEvent.click(screen.getByRole('button', { name: '编辑' }))
    expect(onEdit).toHaveBeenCalled()
  })
})
