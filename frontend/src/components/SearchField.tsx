import type { FormEvent } from 'react'
import { Icon } from './Icons'

type SearchFieldProps = {
  id: string
  label: string
  value: string
  onValueChange: (value: string) => void
  placeholder?: string
  submitLabel?: string
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void
  onClear?: () => void
  className?: string
  disabled?: boolean
}

export default function SearchField({
  id,
  label,
  value,
  onValueChange,
  placeholder = 'Search…',
  submitLabel = 'Search',
  onSubmit,
  onClear,
  className = '',
  disabled = false,
}: SearchFieldProps) {
  const field = (
    <div className="flex flex-col gap-2 sm:flex-row">
      <div className="relative min-w-0 flex-1">
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
        <span
          className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-subtle"
          aria-hidden="true"
        >
          <Icon name="search" className="h-4 w-4" />
        </span>
        <input
          id={id}
          type="search"
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          className="min-h-12 w-full appearance-none rounded-lg border border-border-strong bg-surface py-2.5 pr-11 pl-10 text-sm text-ink placeholder:text-ink-subtle focus:border-brand focus:ring-2 focus:ring-brand/20 disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-ink-subtle"
        />
        {value && !disabled && (
          <button
            type="button"
            onClick={() => {
              onValueChange('')
              onClear?.()
            }}
            className="absolute top-1/2 right-1 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-md text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink"
            aria-label="Clear search"
          >
            <Icon name="close" className="h-4 w-4" />
          </button>
        )}
      </div>

      {onSubmit && (
        <button
          type="submit"
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-brand-strong px-5 text-sm font-semibold text-white transition-colors hover:bg-brand disabled:cursor-not-allowed disabled:opacity-55"
          disabled={disabled}
        >
          <Icon name="search" className="h-4 w-4" />
          {submitLabel}
        </button>
      )}
    </div>
  )

  if (onSubmit) {
    return (
      <form role="search" onSubmit={onSubmit} className={className}>
        {field}
      </form>
    )
  }

  return <div className={className}>{field}</div>
}
