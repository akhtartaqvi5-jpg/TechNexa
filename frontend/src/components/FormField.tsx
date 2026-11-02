import type {
  ChangeEventHandler,
  FocusEventHandler,
  InputHTMLAttributes,
  ReactNode,
} from 'react'

type FormFieldProps = {
  id: string
  label: string
  type?: InputHTMLAttributes<HTMLInputElement>['type']
  value: string
  onChange: ChangeEventHandler<HTMLInputElement>
  onBlur?: FocusEventHandler<HTMLInputElement>
  error?: string
  hint?: string
  autoComplete?: string
  placeholder?: string
  disabled?: boolean
  required?: boolean
  rightElement?: ReactNode
}

export default function FormField({
  id,
  label,
  type = 'text',
  value,
  onChange,
  onBlur,
  error,
  hint,
  autoComplete,
  placeholder,
  disabled = false,
  required = false,
  rightElement,
}: FormFieldProps) {
  const errorId = `${id}-error`
  const hintId = `${id}-hint`
  const describedBy = [hint ? hintId : null, error ? errorId : null]
    .filter(Boolean)
    .join(' ')

  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block text-sm font-medium text-slate-200"
      >
        {label}
        {required && (
          <span className="ml-1 text-cyan-400" aria-hidden="true">
            *
          </span>
        )}
      </label>

      <div className="relative">
        <input
          id={id}
          name={id}
          type={type}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          autoComplete={autoComplete}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className={`w-full rounded-lg border bg-slate-950/70 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 transition-colors focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 ${
            rightElement ? 'pr-12' : ''
          } ${
            error
              ? 'border-rose-400/60 focus:border-rose-300 focus:ring-2 focus:ring-rose-400/20'
              : 'border-white/15 focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20'
          }`}
        />
        {rightElement && (
          <div className="absolute inset-y-0 right-0 flex items-center pr-1.5">
            {rightElement}
          </div>
        )}
      </div>

      {hint && !error && (
        <p id={hintId} className="mt-1.5 text-xs leading-5 text-slate-500">
          {hint}
        </p>
      )}

      {error && (
        <p id={errorId} className="mt-1.5 text-xs leading-5 text-rose-300">
          {error}
        </p>
      )}
    </div>
  )
}
