import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from './Icons'
import type { IconName } from './Icons'

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <div
      className="flex items-center justify-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-6 py-16 text-sm text-slate-300"
      role="status"
      aria-live="polite"
    >
      <span
        className="h-5 w-5 animate-spin rounded-full border-2 border-cyan-400/30 border-t-cyan-400"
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
      className="rounded-2xl border border-rose-400/30 bg-rose-400/10 px-6 py-10 text-center"
      role="alert"
    >
      <p className="text-base font-semibold text-rose-100">
        We could not load this page
      </p>
      <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-rose-200/80">
        {message}
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 rounded-lg bg-rose-100 px-4 py-2 text-sm font-semibold text-rose-950 transition-colors hover:bg-white"
          >
            <Icon name="refresh" className="h-4 w-4" />
            Try again
          </button>
        )}
        <Link
          to={backTo}
          className="rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-200 transition-colors hover:border-white/30 hover:text-white"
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
    <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] px-6 py-14 text-center">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-slate-900 text-cyan-300">
        <Icon name={icon} className="h-5 w-5" />
      </span>
      <h2 className="mt-4 text-base font-semibold text-white">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-400">
        {description}
      </p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}
