import { useState } from 'react'
import type { ChangeEventHandler, FocusEventHandler } from 'react'
import FormField from './FormField'

type PasswordFieldProps = {
  id: string
  label: string
  value: string
  onChange: ChangeEventHandler<HTMLInputElement>
  onBlur?: FocusEventHandler<HTMLInputElement>
  error?: string
  hint?: string
  autoComplete?: string
  placeholder?: string
  disabled?: boolean
  required?: boolean
}

export default function PasswordField({
  id,
  label,
  value,
  onChange,
  onBlur,
  error,
  hint,
  autoComplete,
  placeholder,
  disabled = false,
  required = false,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false)

  return (
    <FormField
      id={id}
      label={label}
      type={visible ? 'text' : 'password'}
      value={value}
      onChange={onChange}
      onBlur={onBlur}
      error={error}
      hint={hint}
      autoComplete={autoComplete}
      placeholder={placeholder}
      disabled={disabled}
      required={required}
      rightElement={
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          className="rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-400 transition-colors hover:bg-white/5 hover:text-cyan-300 focus-visible:text-cyan-300"
        >
          {visible ? 'Hide' : 'Show'}
        </button>
      }
    />
  )
}
