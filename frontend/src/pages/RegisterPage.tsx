import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import AuthLayout from '../layouts/AuthLayout'
import AuthLoading from '../components/AuthLoading'
import FormField from '../components/FormField'
import PasswordField from '../components/PasswordField'
import { useAuth } from '../hooks/useAuth'
import { ApiError } from '../services/http'
import type { RedirectTarget } from '../utils/redirect'
import { safeRedirectPath } from '../utils/redirect'
import {
  validateConfirmPassword,
  validateEmail,
  validateName,
  validatePassword,
} from '../utils/validation'

type FieldErrors = {
  name?: string
  email?: string
  password?: string
  confirmPassword?: string
}

type RegisterLocationState = {
  from?: RedirectTarget
  reason?: string
}

export default function RegisterPage() {
  const { user, status, register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const state = (location.state as RegisterLocationState | null) ?? null

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (status === 'loading') {
    return <AuthLoading />
  }

  if (status === 'authenticated' && user) {
    return <Navigate to={safeRedirectPath(state?.from)} replace />
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (submitting) {
      return
    }

    const nextErrors: FieldErrors = {
      name: validateName(name),
      email: validateEmail(email),
      password: validatePassword(password),
      confirmPassword: validateConfirmPassword(password, confirmPassword),
    }

    if (
      nextErrors.name ||
      nextErrors.email ||
      nextErrors.password ||
      nextErrors.confirmPassword
    ) {
      setErrors(nextErrors)
      setFormError(null)
      return
    }

    setErrors({})
    setFormError(null)
    setSubmitting(true)

    const normalizedEmail = email.trim().toLowerCase()

    try {
      await register({
        name: name.trim(),
        email: normalizedEmail,
        password,
      })

      navigate('/login', {
        replace: true,
        state: {
          registered: true,
          email: normalizedEmail,
          from: state?.from,
          reason: state?.reason,
        },
      })
    } catch (error) {
      if (error instanceof ApiError) {
        setFormError(error.message)
        if (error.status === 409) {
          setErrors((current) => ({
            ...current,
            email: 'An account with this email already exists.',
          }))
        }
      } else {
        setFormError('Unable to create your account right now. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      eyebrow="Join TechNexa"
      title="Create your student account"
      subtitle="Registration is for students. Your account is created with student access."
      footer={
        <p>
          Already have an account?{' '}
          <Link
            to="/login"
            state={{ from: state?.from, reason: state?.reason }}
            className="font-semibold text-cyan-300 transition-colors hover:text-cyan-200"
          >
            Sign in
          </Link>
        </p>
      }
    >
      {formError && (
        <div
          className="mb-5 rounded-lg border border-rose-400/30 bg-rose-400/10 px-3.5 py-3 text-sm text-rose-200"
          role="alert"
        >
          {formError}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <FormField
          id="register-name"
          label="Full name"
          value={name}
          onChange={(event) => {
            setName(event.target.value)
            if (errors.name) {
              setErrors((current) => ({ ...current, name: undefined }))
            }
          }}
          onBlur={() => setErrors((current) => ({ ...current, name: validateName(name) }))}
          error={errors.name}
          autoComplete="name"
          placeholder="Your full name"
          disabled={submitting}
          required
        />

        <FormField
          id="register-email"
          label="Email address"
          type="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value)
            if (errors.email) {
              setErrors((current) => ({ ...current, email: undefined }))
            }
          }}
          onBlur={() => setErrors((current) => ({ ...current, email: validateEmail(email) }))}
          error={errors.email}
          autoComplete="email"
          placeholder="you@college.edu"
          disabled={submitting}
          required
        />

        <PasswordField
          id="register-password"
          label="Password"
          value={password}
          onChange={(event) => {
            setPassword(event.target.value)
            if (errors.password) {
              setErrors((current) => ({ ...current, password: undefined }))
            }
          }}
          onBlur={() =>
            setErrors((current) => ({ ...current, password: validatePassword(password) }))
          }
          error={errors.password}
          hint="At least 8 characters, including one letter and one number."
          autoComplete="new-password"
          placeholder="Create a password"
          disabled={submitting}
          required
        />

        <PasswordField
          id="register-confirm-password"
          label="Confirm password"
          value={confirmPassword}
          onChange={(event) => {
            setConfirmPassword(event.target.value)
            if (errors.confirmPassword) {
              setErrors((current) => ({ ...current, confirmPassword: undefined }))
            }
          }}
          onBlur={() =>
            setErrors((current) => ({
              ...current,
              confirmPassword: validateConfirmPassword(password, confirmPassword),
            }))
          }
          error={errors.confirmPassword}
          autoComplete="new-password"
          placeholder="Re-enter your password"
          disabled={submitting}
          required
        />

        <button
          type="submit"
          disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-400 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {submitting ? (
            <>
              <span
                className="h-4 w-4 animate-spin rounded-full border-2 border-slate-950/30 border-t-slate-950"
                aria-hidden="true"
              />
              Creating account…
            </>
          ) : (
            'Create student account'
          )}
        </button>
      </form>

      <p className="mt-5 text-xs leading-5 text-slate-500">
        Student accounts are created automatically. Admin access is provisioned
        separately and is never available through this form.
      </p>
    </AuthLayout>
  )
}
