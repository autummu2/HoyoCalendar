import { useEffect } from 'react'

interface SettingsPanelProps {
  /** 0 = 关闭；1~7 = 未来 N 个自然日内结束（含今天） */
  endingSoonDays: number
  onChangeEndingSoonDays: (days: number) => void
  onClose: () => void
}

const DAY_OPTIONS = [1, 2, 3, 4, 5, 6, 7]

export function SettingsPanel({
  endingSoonDays,
  onChangeEndingSoonDays,
  onClose,
}: SettingsPanelProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const enabled = endingSoonDays > 0

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        className="relative w-full max-w-sm rounded-xl border p-4 shadow-xl"
        style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 id="settings-title" className="font-semibold" style={{ color: 'var(--text-primary)' }}>
            设置
          </h2>
          <button
            autoFocus
            onClick={onClose}
            aria-label="关闭设置"
            className="text-sm rounded-lg p-1 hover:opacity-70 max-md:min-h-11 max-md:min-w-11 max-md:flex max-md:items-center max-md:justify-center max-md:text-lg"
            style={{ color: 'var(--text-muted)' }}
          >
            ✕
          </button>
        </div>

        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) =>
              onChangeEndingSoonDays(e.target.checked ? endingSoonDays || 3 : 0)
            }
            style={{ accentColor: '#F59E0B' }}
            className="h-4 w-4"
          />
          <span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
            标注即将结束的活动
          </span>
        </label>

        <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
          在月/周视图的色条末端和详情栏用黄色感叹号标出即将结束的活动。
        </p>

        {enabled && (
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
      </div>
    </div>
  )
}
