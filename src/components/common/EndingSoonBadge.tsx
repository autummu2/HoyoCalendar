interface EndingSoonBadgeProps {
  className?: string
}

/** 即将结束的活动徽标：黄色圆底 + 加粗红色感叹号（日历色条与详情栏共用）。 */
export function EndingSoonBadge({ className = '' }: EndingSoonBadgeProps) {
  return (
    <span className={`inline-flex shrink-0 ${className}`} aria-hidden="true">
      <svg viewBox="0 0 100 100" width="16" height="16" focusable="false">
        <circle
          cx="50"
          cy="50"
          r="47"
          fill="#FFD60A"
          stroke="rgba(0,0,0,0.18)"
          strokeWidth="3"
        />
        {/* 感叹号用形状画出来，比同尺寸字体更粗 */}
        <rect x="40" y="19" width="20" height="36" rx="10" fill="#FF3B30" />
        <circle cx="50" cy="69" r="10.5" fill="#FF3B30" />
      </svg>
    </span>
  )
}
