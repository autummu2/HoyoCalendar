import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { SettingsPanel } from './SettingsPanel'

function renderPanel(endingSoonDays: number, advancedEnabled = false) {
  const spies = {
    ending: vi.fn(),
    advanced: vi.fn(),
    rules: vi.fn(),
    theme: vi.fn(),
  }
  render(
    <SettingsPanel
      theme="light"
      onToggleTheme={spies.theme}
      endingSoonDays={endingSoonDays}
      onChangeEndingSoonDays={spies.ending}
      advancedEnabled={advancedEnabled}
      onChangeAdvancedEnabled={spies.advanced}
      advancedRules={[]}
      onChangeAdvancedRules={spies.rules}
      availableTypes={[]}
      onClose={() => {}}
    />,
  )
  return spies
}

const endingSoonCheckbox = () =>
  screen.getByRole('checkbox', { name: '标注即将结束的活动' })

describe('SettingsPanel', () => {
  it('勾选即将结束后默认 3 天', () => {
    const spies = renderPanel(0)
    fireEvent.click(endingSoonCheckbox())
    expect(spies.ending).toHaveBeenCalledWith(3)
  })

  it('选择 N 天会回传对应数字', () => {
    const spies = renderPanel(3)
    fireEvent.click(screen.getByRole('button', { name: '5 天' }))
    expect(spies.ending).toHaveBeenCalledWith(5)
  })

  it('取消勾选回传 0', () => {
    const spies = renderPanel(3)
    fireEvent.click(endingSoonCheckbox())
    expect(spies.ending).toHaveBeenCalledWith(0)
  })

  it('启用高级筛选时回传开启并补一条空规则', () => {
    const spies = renderPanel(0)
    fireEvent.click(screen.getByRole('checkbox', { name: '启用高级筛选' }))
    expect(spies.advanced).toHaveBeenCalledWith(true)
    expect(spies.rules).toHaveBeenCalledTimes(1)
    expect(spies.rules.mock.calls[0][0]).toHaveLength(1)
  })

  it('主题按钮回传切换', () => {
    const spies = renderPanel(0)
    fireEvent.click(screen.getByRole('button', { name: '🌙 暗色' }))
    expect(spies.theme).toHaveBeenCalled()
  })
})
