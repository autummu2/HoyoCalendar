import { useEffect, useRef } from 'react'
import { AdvancedRuleEditor } from './AdvancedRuleEditor'
import { createRule, type AdvancedRule } from '../../lib/advanced-filter'

interface SettingsPanelProps {
  theme: 'light' | 'dark'
  onToggleTheme: () => void
  /** 0 = 关闭；1~7 = 未来 N 个自然日内结束（含今天） */
  endingSoonDays: number
  onChangeEndingSoonDays: (days: number) => void
  advancedEnabled: boolean
  onChangeAdvancedEnabled: (enabled: boolean) => void
  advancedRules: AdvancedRule[]
  onChangeAdvancedRules: (rules: AdvancedRule[]) => void
  availableTypes: string[]
  /** 打开时定位到某一节（高级筛选的「编辑」按钮用） */
  focusSection?: 'advanced'
  onClose: () => void
}

const DAY_OPTIONS = [1, 2, 3, 4, 5, 6, 7]

const sectionTitleStyle = { color: 'var(--text-primary)' }

export function SettingsPanel({
  theme,
  onToggleTheme,
  endingSoonDays,
  onChangeEndingSoonDays,
  advancedEnabled,
  onChangeAdvancedEnabled,
  advancedRules,
  onChangeAdvancedRules,
  availableTypes,
  focusSection,
  onClose,
}: SettingsPanelProps) {
  const advancedRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  useEffect(() => {
    if (focusSection === 'advanced') {
      advancedRef.current?.scrollIntoView({ block: 'start' })
    }
  }, [focusSection])

  const endingSoonOn = endingSoonDays > 0

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        className="relative flex max-h-[85dvh] w-full max-w-lg flex-col overflow-hidden rounded-xl border shadow-xl"
        style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
      >
        <div
          className="flex items-center justify-between border-b px-4 py-3"
          style={{ borderColor: 'var(--border-color)' }}
        >
          <h2 id="settings-title" className="font-semibold" style={sectionTitleStyle}>
            设置
          </h2>
          <button
            autoFocus
            onClick={onClose}
            aria-label="关闭设置"
            className="text-sm rounded-lg p-1 hover:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 max-md:min-h-11 max-md:min-w-11 max-md:flex max-md:items-center max-md:justify-center max-md:text-lg"
            style={{ color: 'var(--text-muted)' }}
          >
            ✕
          </button>
        </div>

        <div className="overflow-y-auto overscroll-contain px-4 py-3">
          {/* ===== 外观 ===== */}
          <section>
            <h3 className="mb-2 text-sm font-semibold" style={sectionTitleStyle}>
              外观
            </h3>
            <div className="flex items-center gap-1.5" role="group" aria-label="主题">
              {(['light', 'dark'] as const).map((t) => {
                const active = theme === t
                return (
                  <button
                    key={t}
                    onClick={() => {
                      if (!active) onToggleTheme()
                    }}
                    aria-pressed={active}
                    className="rounded-md border px-3 py-1.5 text-sm transition-colors max-md:min-h-9"
                    style={{
                      borderColor: active ? '#6366F1' : 'var(--border-color)',
                      backgroundColor: active ? 'rgba(99, 102, 241, 0.12)' : 'transparent',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {t === 'light' ? '☀️ 亮色' : '🌙 暗色'}
                  </button>
                )
              })}
            </div>
          </section>

          {/* ===== 即将结束 ===== */}
          <section
            className="mt-4 border-t pt-3"
            style={{ borderColor: 'var(--border-color)' }}
          >
            <h3 className="mb-2 text-sm font-semibold" style={sectionTitleStyle}>
              即将结束
            </h3>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={endingSoonOn}
                onChange={(e) =>
                  onChangeEndingSoonDays(e.target.checked ? endingSoonDays || 3 : 0)
                }
                style={{ accentColor: '#F59E0B' }}
                className="h-4 w-4"
              />
              <span className="text-sm font-medium" style={sectionTitleStyle}>
                标注即将结束的活动
              </span>
            </label>

            <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
              在月/周视图的色条末端和详情栏用黄色感叹号标出即将结束的活动。
            </p>

            {endingSoonOn && (
              <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="提前天数">
                {DAY_OPTIONS.map((n) => {
                  const active = endingSoonDays === n
                  return (
                    <button
                      key={n}
                      onClick={() => onChangeEndingSoonDays(n)}
                      aria-pressed={active}
                      className="rounded-md border px-3 py-1 text-sm transition-colors max-md:min-h-9"
                      style={{
                        borderColor: active ? '#F59E0B' : 'var(--border-color)',
                        backgroundColor: active ? 'rgba(245, 158, 11, 0.15)' : 'transparent',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {n} 天
                    </button>
                  )
                })}
              </div>
            )}
          </section>

          {/* ===== 高级筛选 ===== */}
          <section
            ref={advancedRef}
            className="mt-4 border-t pt-3"
            style={{ borderColor: 'var(--border-color)' }}
          >
            <h3 className="mb-2 text-sm font-semibold" style={sectionTitleStyle}>
              高级筛选
            </h3>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={advancedEnabled}
                onChange={(e) => {
                  const on = e.target.checked
                  onChangeAdvancedEnabled(on)
                  if (on && advancedRules.length === 0) {
                    onChangeAdvancedRules([createRule()])
                  }
                }}
                style={{ accentColor: '#6366F1' }}
                className="h-4 w-4"
              />
              <span className="text-sm font-medium" style={sectionTitleStyle}>
                启用高级筛选
              </span>
            </label>
            <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
              开启后隐藏普通筛选栏，改为在筛选栏位置显示规则摘要；完成状态筛选保留在摘要条右侧。
            </p>

            {advancedEnabled && (
              <div className="mt-3">
                <AdvancedRuleEditor
                  rules={advancedRules}
                  onChangeRules={onChangeAdvancedRules}
                  availableTypes={availableTypes}
                />
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
