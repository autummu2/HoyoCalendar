import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { SettingsPanel } from './SettingsPanel'

function renderPanel(endingSoonDays: number) {
  const onChangeEndingSoonDays = vi.fn()
  render(
    <SettingsPanel
      endingSoonDays={endingSoonDays}
      onChangeEndingSoonDays={onChangeEndingSoonDays}
      onClose={() => {}}
    />,
  )
  return onChangeEndingSoonDays
}

describe('SettingsPanel', () => {
  it('勾选后默认 3 天', () => {
    const onChange = renderPanel(0)
    fireEvent.click(screen.getByRole('checkbox'))
    expect(onChange).toHaveBeenCalledWith(3)
  })

  it('选择 N 天会回传对应数字', () => {
    const onChange = renderPanel(3)
    fireEvent.click(screen.getByRole('button', { name: '5 天' }))
    expect(onChange).toHaveBeenCalledWith(5)
  })

  it('取消勾选回传 0', () => {
    const onChange = renderPanel(3)
    fireEvent.click(screen.getByRole('checkbox'))
    expect(onChange).toHaveBeenCalledWith(0)
  })
})
