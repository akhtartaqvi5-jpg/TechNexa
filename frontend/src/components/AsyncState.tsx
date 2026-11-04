import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from './Icons'
import type { IconName } from './Icons'
import { buttonClasses } from './buttonStyles'

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <div
      className="flex items-center justify-center gap-3 rounded-2xl border border-border bg-surface px-6 py-16 text-sm text-ink-muted shadow-card"
      role="status"
      aria-live="polite"
    >
      <span
        className="h-5 w-5 animate-spin rounded-full border-2 border-brand/25 border-t-brand"
        aria-hidden="true"
      />
      {label}
    </div>
  )
}

type ErrorStateProps = {
  message: string
  onRetry?: () => void
  backTo?: string
  backLabel?: string
}

export function ErrorState({
  message,
  onRetry,
  backTo = '/branches',
  backLabel = 'Back to catalogue',
}: ErrorStateProps) {
  return (
    <div
      className="rounded-2xl border border-danger/30 bg-danger-soft px-6 py-10 text-center"
      role="alert"
    >
      <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-surface text-danger">
        <Icon name="alert" className="h-5 w-5" />
      </span>
      <p className="mt-4 text-base font-semibold text-ink">
        We could not load this page
      </p>
      <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-ink-muted">
        {message}
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className={buttonClasses({ variant: 'primary' })}
          >
            <Icon name="refresh" className="h-4 w-4" />
            Try again
          </button>
        )}
        <Link
          to={backTo}
          className={buttonClasses({ variant: 'secondary' })}
        >
          {backLabel}
        </Link>
      </div>
    </div>
  )
}

type EmptyStateProps = {
  icon?: IconName
  title: string
  description: string
  action?: ReactNode
}

export function EmptyState({
  icon = 'book',
  title,
  description,
  action,
}: EmptyStateProps) {
  return (
    <div className="rounded-2xl border border-dashed border-border-strong bg-surface/70 px-6 py-14 text-center">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-brand/20 bg-brand-soft text-brand-strong">
        <Icon name={icon} className="h-5 w-5" />
      </span>
      <h2 className="mt-4 text-base font-semibold text-ink">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-ink-muted">
        {description}
      </p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}
