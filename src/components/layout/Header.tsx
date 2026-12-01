import { WEEKDAY_LABELS } from '../../lib/constants'

type ViewMode = 'month' | 'week' | 'day'

interface HeaderProps {
  onOpenSettings: () => void
  viewMode: ViewMode
  onChangeView: (mode: ViewMode) => void
  navLabel: string
  onPrev: () => void
  onNext: () => void
  onToday: () => void
}

const VIEW_OPTIONS: { mode: ViewMode; label: string }[] = [
  { mode: 'month', label: '月' },
  { mode: 'week', label: '周' },
  { mode: 'day', label: '日' },
]

export function Header({
  onOpenSettings,
  viewMode,
  onChangeView,
  navLabel,
  onPrev,
  onNext,
  onToday,
}: HeaderProps) {
  return (
    <header
      className="flex flex-wrap items-center justify-between gap-y-2 border-b px-3 pb-2 pt-[calc(0.5rem+env(safe-area-inset-top))] md:flex-nowrap md:gap-y-0 md:px-6 md:pb-4 md:pt-4"
      style={{ borderColor: 'var(--border-color)' }}
    >
      {/* Left: Logo & Title + View Switcher */}
      <div className="flex min-w-0 items-center gap-2 md:gap-4">
        <div className="flex min-w-0 items-center gap-2">
          <span className="text-xl md:text-2xl">🎮</span>
          <h1 className="min-w-0 truncate text-base font-semibold md:text-xl" style={{ color: 'var(--text-primary)' }}>
            米游活动日历
          </h1>
        </div>

        {/* View Switcher */}
        <div className="flex shrink-0 items-center rounded-lg border" style={{ borderColor: 'var(--border-color)' }}>
          {VIEW_OPTIONS.map(({ mode, label }) => (
            <button
              key={mode}
              onClick={() => onChangeView(mode)}
              className="px-2 py-1 text-sm font-medium transition-colors first:rounded-l-lg last:rounded-r-lg max-md:min-h-9 md:px-3"
              style={{
                backgroundColor: viewMode === mode ? 'var(--bg-hover)' : 'transparent',
                color: viewMode === mode ? 'var(--text-primary)' : 'var(--text-muted)',
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Center: Navigation（手机上落到第二行） */}
      <div className="order-3 flex w-full items-center justify-center gap-2 md:order-none md:w-auto md:gap-4">
        <button
          onClick={onPrev}
          className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors max-md:flex max-md:min-h-11 max-md:min-w-11 max-md:items-center max-md:justify-center"
          aria-label="上一级"
        >
          ◀
        </button>
        <h2
          className="min-w-0 flex-1 truncate text-center text-base font-medium md:min-w-40 md:flex-none md:text-lg"
          style={{ color: 'var(--text-primary)' }}
        >
          {navLabel}
        </h2>
        <button
          onClick={onNext}
          className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors max-md:flex max-md:min-h-11 max-md:min-w-11 max-md:items-center max-md:justify-center"
          aria-label="下一级"
        >
          ▶
        </button>
        <button
          onClick={onToday}
          className="px-3 py-1 text-sm rounded-md border transition-colors max-md:inline-flex max-md:min-h-10 max-md:items-center max-md:justify-center"
          style={{ borderColor: 'var(--border-color)', color: 'var(--text-secondary)' }}
        >
          今天
        </button>
      </div>

      {/* Right: Settings（主题切换已移入设置面板） */}
      <div className="flex shrink-0 items-center">
        <button
          onClick={onOpenSettings}
          aria-label="设置"
          className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 transition-colors hover:bg-gray-100 dark:hover:bg-gray-800 max-md:min-h-11 max-md:min-w-11 max-md:justify-center"
          style={{ borderColor: 'var(--border-color)', color: 'var(--text-secondary)' }}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M4 6h16M4 12h16M4 18h16" />
            <circle cx="9" cy="6" r="2.2" fill="var(--bg-primary)" />
            <circle cx="15" cy="12" r="2.2" fill="var(--bg-primary)" />
            <circle cx="9" cy="18" r="2.2" fill="var(--bg-primary)" />
          </svg>
          <span className="text-sm max-md:hidden">设置</span>
        </button>
      </div>
    </header>
  )
}

/** 格式化周视图导航标签 "8月4日 - 8月10日" */
export function formatWeekLabel(weekStart: string, weekEnd: string): string {
  const [, sm, sd] = weekStart.split('-').map(Number)
  const [, em, ed] = weekEnd.split('-').map(Number)
  if (sm === em) {
    return `${sm}月${sd}日 - ${ed}日`
  }
  return `${sm}月${sd}日 - ${em}月${ed}日`
}

/** 格式化日视图导航标签 "2026年8月5日 周二" */
export function formatDayLabel(date: string): string {
  const d = new Date(date)
  const y = d.getFullYear()
  const m = d.getMonth() + 1
  const day = d.getDate()
  // getDay: 0=Sun → 6, 1=Mon → 0
  const wd = d.getDay() === 0 ? 6 : d.getDay() - 1
  return `${y}年${m}月${day}日 周${WEEKDAY_LABELS[wd]}`
}
