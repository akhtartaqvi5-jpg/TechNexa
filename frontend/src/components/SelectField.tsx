import type { ChangeEventHandler, ReactNode } from 'react'

type SelectFieldProps = {
  id: string
  label: string
  value: string
  onChange: ChangeEventHandler<HTMLSelectElement>
  children: ReactNode
  error?: string
  hint?: string
  disabled?: boolean
  required?: boolean
  className?: string
}

export default function SelectField({
  id,
  label,
  value,
  onChange,
  children,
  error,
  hint,
  disabled = false,
  required = false,
  className = '',
}: SelectFieldProps) {
  const errorId = `${id}-error`
  const hintId = `${id}-hint`
  const describedBy = [hint ? hintId : null, error ? errorId : null]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
        {required && (
          <span className="ml-1 text-danger" aria-hidden="true">
            *
          </span>
        )}
      </label>
      <select
        id={id}
        value={value}
        onChange={onChange}
        disabled={disabled}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={`min-h-11 w-full rounded-lg border bg-surface px-3.5 text-sm text-ink focus:border-brand focus:ring-2 focus:ring-brand/20 disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-ink-subtle ${
          error ? 'border-danger' : 'border-border-strong'
        }`}
      >
        {children}
      </select>
      {hint && (
        <p id={hintId} className="mt-1.5 text-xs text-ink-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="mt-1.5 text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  )
}
