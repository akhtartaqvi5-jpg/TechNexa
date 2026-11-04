import type { ReactNode } from 'react'

export type BadgeTone =
  | 'neutral'
  | 'brand'
  | 'accent'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'plum'

const toneClasses: Record<BadgeTone, string> = {
  neutral: 'border-border bg-surface-muted text-ink-muted',
  brand: 'border-brand/30 bg-brand-soft text-brand-strong',
  accent: 'border-accent/40 bg-accent-soft text-accent-ink',
  success: 'border-success/30 bg-success-soft text-success',
  warning: 'border-warning/30 bg-warning-soft text-warning-ink',
  danger: 'border-danger/30 bg-danger-soft text-danger',
  info: 'border-info/30 bg-info-soft text-info',
  plum: 'border-plum/30 bg-plum-soft text-plum',
}

type BadgeProps = {
  tone?: BadgeTone
  children: ReactNode
  className?: string
  dot?: boolean
}

export default function Badge({
  tone = 'neutral',
  children,
  className = '',
  dot = false,
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${toneClasses[tone]} ${className}`}
    >
      {dot && (
        <span
          className="h-1.5 w-1.5 rounded-full bg-current"
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  )
}
