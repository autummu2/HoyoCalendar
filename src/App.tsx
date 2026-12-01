import { useState, useCallback, useMemo, useEffect } from 'react'
import { useTheme } from './hooks/useTheme'
import { useEvents } from './hooks/useEvents'
import { useCompletedEvents } from './hooks/useCompletedEvents'
import { usePersistedState } from './hooks/usePersistedState'
import { GAME_META } from './types/events'
import { buildCalendarGrid, getToday, parseDate, formatDate, isDateInRange, isEndingSoon } from './lib/date-utils'
import { MONTH_LABELS } from './lib/constants'
import { Header, formatWeekLabel, formatDayLabel } from './components/layout/Header'
import { CalendarGrid } from './components/calendar/CalendarGrid'
import { DayView } from './components/calendar/DayView'
import { EventDetail } from './components/event/EventDetail'
import { GameFilter } from './components/filter/GameFilter'
import { TypeFilter } from './components/filter/TypeFilter'
import { CompletionFilter } from './components/filter/CompletionFilter'
import { AdvancedFilterBar } from './components/filter/AdvancedFilterBar'
import { SettingsPanel } from './components/settings/SettingsPanel'
import { matchesAdvancedFilter, type AdvancedRule } from './lib/advanced-filter'

type ViewMode = 'month' | 'week' | 'day'

/** 剪除筛选里不在 validKeys 中的键；无变化时返回原引用（避免多余渲染） */
function pruneFilterKeys(
  filter: Record<string, 'include' | 'exclude'>,
  validKeys: Set<string>,
): Record<string, 'include' | 'exclude'> {
  if (Object.keys(filter).every((k) => validKeys.has(k))) return filter
  const next: Record<string, 'include' | 'exclude'> = {}
  for (const [k, v] of Object.entries(filter)) {
    if (validKeys.has(k)) next[k] = v
  }
  return next
}

export default function App() {
  // ===== 主题 =====
  const { theme, toggleTheme } = useTheme()

  // ===== 日期与视图状态 =====
  const today = getToday()
  const [viewMode, setViewMode] = useState<ViewMode>('month')
  const [currentYear, setCurrentYear] = useState(() => new Date().getFullYear())
  const [currentMonth, setCurrentMonth] = useState(() => new Date().getMonth() + 1)
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [highlightedEventId, setHighlightedEventId] = useState<string | null>(null)
  // 详情面板独立开关：导航（切视图、翻周/翻月、今天）只移动 selectedDate，不弹面板
  const [detailOpen, setDetailOpen] = useState(false)

  // ===== 筛选状态（三态: undefined=无, 'include'=包含, 'exclude'=排除）=====
  // 持久化到 localStorage，刷新后保留上次的筛选
  const [gameFilter, setGameFilter] = usePersistedState<Record<string, 'include' | 'exclude'>>('hoyo-calendar-game-filter', {})
  const [typeFilter, setTypeFilter] = usePersistedState<Record<string, 'include' | 'exclude'>>('hoyo-calendar-type-filter', {})
  const [completionFilter, setCompletionFilter] = usePersistedState<('incomplete' | 'complete')[]>('hoyo-calendar-completion-filter', [])
  // 即将结束标注：0=关闭，1~7=未来 N 个自然日内结束（含今天）
  const [endingSoonSetting, setEndingSoonSetting] = usePersistedState<number>('hoyo-calendar-ending-soon-days', 0)
  const endingSoonDays = Math.min(7, Math.max(0, Math.floor(endingSoonSetting)))
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [settingsFocus, setSettingsFocus] = useState<'advanced' | undefined>(undefined)
  // 高级筛选：启用后替代游戏/类型筛选，完成状态筛选仍然生效
  const [advancedEnabled, setAdvancedEnabled] = usePersistedState<boolean>('hoyo-calendar-advanced-filter', false)
  const [advancedRules, setAdvancedRules] = usePersistedState<AdvancedRule[]>('hoyo-calendar-advanced-rules', [])
  // 手机端筛选栏默认收起，避免占掉半个屏幕；桌面端始终展开（由 md: 样式还原）
  const [filtersOpen, setFiltersOpen] = useState(false)
  const activeFilterCount =
    Object.keys(gameFilter).length +
    Object.keys(typeFilter).length +
    (completionFilter.length === 1 ? 1 : 0)

  // ===== 完成状态 =====
  const { isCompleted, toggleComplete } = useCompletedEvents()

  // ===== 活动数据 =====
  const { events, loading, error } = useEvents()

  // 从数据中动态收集类型列表（用于筛选器）
  const availableTypes = useMemo(() => {
    const seen = new Set<string>()
    for (const e of events) {
      if (e.type) seen.add(e.type)
    }
    return [...seen].sort()
  }, [events])

  // 数据加载完成后，剪除筛选里已不存在的类型/游戏键
  // （类型改名/删除后，localStorage 里的旧键若不清理会导致日历全空）
  useEffect(() => {
    if (loading) return
    setTypeFilter((prev) => pruneFilterKeys(prev, new Set(availableTypes)))
    setGameFilter((prev) => pruneFilterKeys(prev, new Set(Object.keys(GAME_META))))
  }, [loading, availableTypes, setTypeFilter, setGameFilter])

  // ===== 筛选后的活动 =====
  const filteredEvents = useMemo(() => {
    const completionActive = completionFilter.length === 1

    const gameIncludes = Object.entries(gameFilter).filter(([, v]) => v === 'include').map(([k]) => k)
    const gameExcludes = Object.entries(gameFilter).filter(([, v]) => v === 'exclude').map(([k]) => k)
    const typeIncludes = Object.entries(typeFilter).filter(([, v]) => v === 'include').map(([k]) => k)
    const typeExcludes = Object.entries(typeFilter).filter(([, v]) => v === 'exclude').map(([k]) => k)

    return events.filter((e) => {
      if (advancedEnabled) {
        // 高级筛选替代游戏/类型筛选，多条规则取并集
        if (!matchesAdvancedFilter(e, advancedRules)) return false
      } else {
        // 游戏三态筛选
        if (gameIncludes.length > 0 && !gameIncludes.includes(e.game)) return false
        if (gameExcludes.includes(e.game)) return false
        // 类型三态筛选
        if (typeIncludes.length > 0 && !typeIncludes.includes(e.type)) return false
        if (typeExcludes.includes(e.type)) return false
      }
      // 完成状态：两种模式下都生效
      if (completionActive) {
        const done = isCompleted(e.id)
        if (completionFilter[0] === 'complete' && !done) return false
        if (completionFilter[0] === 'incomplete' && done) return false
      }
      return true
    })
  }, [events, gameFilter, typeFilter, completionFilter, isCompleted, advancedEnabled, advancedRules])

  // ===== 即将结束的活动 id（只影响月/周视图的色条右端） =====
  const endingSoonEventIds = useMemo(() => {
    if (endingSoonDays <= 0) return new Set<string>()
    return new Set(
      events
        .filter((e) => isEndingSoon(e.end_date, today, endingSoonDays))
        .map((e) => e.id),
    )
  }, [events, today, endingSoonDays])

  // ===== 日历网格 =====
  const fullGrid = buildCalendarGrid(currentYear, currentMonth)

  // 周视图：只显示包含 selectedDate 的那一周
  const displayWeeks = useMemo(() => {
    if (viewMode !== 'week') return fullGrid
    const focusDate = selectedDate ?? today
    const wi = fullGrid.findIndex((w) => w.some((d) => d.date === focusDate))
    return wi >= 0 ? [fullGrid[wi]] : fullGrid
  }, [viewMode, fullGrid, selectedDate, today])

  // ===== 导航标签 =====
  const navLabel = useMemo(() => {
    switch (viewMode) {
      case 'month':
        return `${currentYear}年 ${MONTH_LABELS[currentMonth - 1]}`
      case 'week': {
        const focusDate = selectedDate ?? today
        const wi = fullGrid.findIndex((w) => w.some((d) => d.date === focusDate))
        if (wi >= 0) {
          return formatWeekLabel(fullGrid[wi][0].date, fullGrid[wi][6].date)
        }
        return ''
      }
      case 'day':
        return formatDayLabel(selectedDate ?? today)
    }
  }, [viewMode, currentYear, currentMonth, selectedDate, today, fullGrid])

  // ===== 导航逻辑（按视图模式） =====
  const syncMonthToDate = useCallback((dateStr: string) => {
    const d = parseDate(dateStr)
    setCurrentYear(d.getFullYear())
    setCurrentMonth(d.getMonth() + 1)
  }, [])

  const goPrev = useCallback(() => {
    if (viewMode === 'month') {
      if (currentMonth === 1) { setCurrentYear((y) => y - 1); setCurrentMonth(12) }
      else { setCurrentMonth((m) => m - 1) }
    } else if (viewMode === 'week') {
      const base = selectedDate ?? today
      const d = parseDate(base)
      d.setDate(d.getDate() - 7)
      const newDate = formatDate(d)
      setSelectedDate(newDate)
      syncMonthToDate(newDate)
    } else {
      const base = selectedDate ?? today
      const d = parseDate(base)
      d.setDate(d.getDate() - 1)
      const newDate = formatDate(d)
      setSelectedDate(newDate)
      syncMonthToDate(newDate)
    }
  }, [viewMode, currentMonth, selectedDate, today, syncMonthToDate])

  const goNext = useCallback(() => {
    if (viewMode === 'month') {
      if (currentMonth === 12) { setCurrentYear((y) => y + 1); setCurrentMonth(1) }
      else { setCurrentMonth((m) => m + 1) }
    } else if (viewMode === 'week') {
      const base = selectedDate ?? today
      const d = parseDate(base)
      d.setDate(d.getDate() + 7)
      const newDate = formatDate(d)
      setSelectedDate(newDate)
      syncMonthToDate(newDate)
    } else {
      const base = selectedDate ?? today
      const d = parseDate(base)
      d.setDate(d.getDate() + 1)
      const newDate = formatDate(d)
      setSelectedDate(newDate)
      syncMonthToDate(newDate)
    }
  }, [viewMode, currentMonth, selectedDate, today, syncMonthToDate])

  const goToday = useCallback(() => {
    const now = new Date()
    setCurrentYear(now.getFullYear())
    setCurrentMonth(now.getMonth() + 1)
    setSelectedDate(today)
  }, [today])

  // 切换视图时，如果还没有选中日期则自动定位到今天
  const handleChangeView = useCallback((mode: ViewMode) => {
    setViewMode(mode)
    if (!selectedDate && mode !== 'month') {
      setSelectedDate(today)
    }
  }, [selectedDate, today])

  // ===== 选中日期的活动 =====
  const selectedEvents = selectedDate
    ? filteredEvents.filter((e) => isDateInRange(selectedDate, e.start_date, e.end_date))
    : []

  const handleSelectDate = useCallback((date: string) => {
    setSelectedDate(date)
    setHighlightedEventId(null)
    setDetailOpen(true)
  }, [])

  const handleSelectEvent = useCallback((date: string, eventId: string) => {
    setSelectedDate(date)
    setHighlightedEventId(eventId)
    setDetailOpen(true)
  }, [])

  const handleCloseDetail = useCallback(() => {
    setDetailOpen(false)
    setHighlightedEventId(null)
    // 月视图里选中态只服务于详情，关掉就一并清掉；
    // 周视图的 selectedDate 还决定显示哪一周，不能清，否则会跳回本周
    if (viewMode === 'month') setSelectedDate(null)
  }, [viewMode])

  // ===== 错误状态 =====
  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen" style={{ color: 'var(--text-secondary)' }}>
        <p>加载活动数据失败：{error}</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-dvh" style={{ backgroundColor: 'var(--bg-primary)' }}>
      <Header
        onOpenSettings={() => {
          setSettingsFocus(undefined)
          setSettingsOpen(true)
        }}
        viewMode={viewMode}
        onChangeView={handleChangeView}
        navLabel={navLabel}
        onPrev={goPrev}
        onNext={goNext}
        onToday={goToday}
      />

      {/* ===== 筛选栏（高级筛选开启时由摘要条替代） ===== */}
      {advancedEnabled ? (
        <AdvancedFilterBar
          rules={advancedRules}
          completionSelected={completionFilter}
          onChangeCompletion={setCompletionFilter}
          onEdit={() => {
            setSettingsFocus('advanced')
            setSettingsOpen(true)
          }}
        />
      ) : (
        <div
          className="border-b"
          style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
        >
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            aria-expanded={filtersOpen}
            aria-controls="filter-panel"
            className="flex w-full items-center justify-between px-3 py-2 text-sm font-medium md:hidden"
            style={{ color: 'var(--text-secondary)' }}
          >
            <span>筛选{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
            <span aria-hidden="true">{filtersOpen ? '▲' : '▼'}</span>
          </button>

          <div
            id="filter-panel"
            className={`flex flex-col gap-2 px-3 pb-2 max-md:max-h-[45dvh] max-md:overflow-y-auto max-md:overscroll-contain md:flex-row md:flex-wrap md:items-center md:gap-4 md:px-6 md:py-2 ${
              filtersOpen ? '' : 'max-md:hidden'
            }`}
          >
            <GameFilter state={gameFilter} onChange={setGameFilter} />
            <TypeFilter availableTypes={availableTypes} state={typeFilter} onChange={setTypeFilter} />
            <CompletionFilter selected={completionFilter} onChange={setCompletionFilter} />
          </div>
        </div>
      )}

      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* 主内容区 */}
        <div className="flex-1 min-w-0 flex flex-col overflow-auto overscroll-contain">
          {loading ? (
            <div className="flex items-center justify-center flex-1" style={{ color: 'var(--text-muted)' }}>
              <p>加载中...</p>
            </div>
          ) : viewMode === 'day' ? (
            <DayView
              date={selectedDate ?? today}
              events={selectedEvents}
              highlightedEventId={highlightedEventId}
              isCompleted={isCompleted}
              onToggleComplete={toggleComplete}
              onSelectEvent={(id) => setHighlightedEventId(id)}
            />
          ) : (
            <CalendarGrid
              weeks={displayWeeks}
              events={filteredEvents}
              selectedDate={selectedDate}
              endingSoonEventIds={endingSoonEventIds}
              today={today}
              onSelectDate={handleSelectDate}
              onSelectEvent={handleSelectEvent}
            />
          )}
        </div>

        {/* 活动详情侧栏（月/周视图时显示；手机上为底部抽屉，配背板） */}
        {viewMode !== 'day' && selectedDate && detailOpen && (
          <>
            <div
              className="fixed inset-0 z-40 bg-black/40 touch-none md:hidden"
              onClick={handleCloseDetail}
              aria-hidden="true"
            />
            <EventDetail
              events={selectedEvents}
              date={selectedDate}
              highlightedEventId={highlightedEventId}
              endingSoonEventIds={endingSoonEventIds}
              today={today}
              isCompleted={isCompleted}
              onToggleComplete={toggleComplete}
              onClose={handleCloseDetail}
            />
          </>
        )}
      </div>

      {settingsOpen && (
        <SettingsPanel
          theme={theme}
          onToggleTheme={toggleTheme}
          endingSoonDays={endingSoonDays}
          onChangeEndingSoonDays={setEndingSoonSetting}
          advancedEnabled={advancedEnabled}
          onChangeAdvancedEnabled={setAdvancedEnabled}
          advancedRules={advancedRules}
          onChangeAdvancedRules={setAdvancedRules}
          availableTypes={availableTypes}
          focusSection={settingsFocus}
          onClose={() => {
            setSettingsOpen(false)
            setSettingsFocus(undefined)
          }}
        />
      )}
    </div>
  )
}
