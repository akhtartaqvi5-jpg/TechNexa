import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import AuthLayout from '../layouts/AuthLayout'
import AuthLoading from '../components/AuthLoading'
import Button from '../components/Button'
import FormField from '../components/FormField'
import PasswordField from '../components/PasswordField'
import { Icon } from '../components/Icons'
import { useAuth } from '../hooks/useAuth'
import { ApiError } from '../services/http'
import type { RedirectTarget } from '../utils/redirect'
import { safeRedirectPath } from '../utils/redirect'
import { validateEmail, validateLoginPassword } from '../utils/validation'

type LoginLocationState = {
  from?: RedirectTarget
  registered?: boolean
  email?: string
  reason?: string
}

type FieldErrors = {
  email?: string
  password?: string
}

function safeRedirect(state: LoginLocationState | null): string {
  return safeRedirectPath(state?.from)
}

export default function LoginPage() {
  const { user, status, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const state = (location.state as LoginLocationState | null) ?? null

  const [email, setEmail] = useState(state?.email ?? '')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (status === 'loading') {
    return <AuthLoading />
  }

  if (status === 'authenticated' && user) {
    return <Navigate to={safeRedirect(state)} replace />
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (submitting) {
      return
    }

    const nextErrors: FieldErrors = {
      email: validateEmail(email),
      password: validateLoginPassword(password),
    }

    if (nextErrors.email || nextErrors.password) {
      setErrors(nextErrors)
      setFormError(null)
      return
    }

    setErrors({})
    setFormError(null)
    setSubmitting(true)

    try {
      await login({ email: email.trim(), password })
      navigate(safeRedirect(state), { replace: true })
    } catch (error) {
      if (error instanceof ApiError) {
        setFormError(error.message)
      } else {
        setFormError('Unable to sign in right now. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      eyebrow="Welcome back"
      title="Sign in to TechNexa"
      subtitle="Continue to your saved resources, contributions, and private library."
      footer={
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p>
            New to TechNexa?{' '}
            <Link
              to="/register"
              className="font-semibold text-brand-strong underline decoration-brand/30 underline-offset-4 transition-colors hover:text-brand hover:decoration-brand"
            >
              Create an account
            </Link>
          </p>
          <Link
            to="/"
            className="inline-flex items-center gap-1 text-xs text-ink-muted transition-colors hover:text-ink"
          >
            Continue browsing
            <Icon name="chevronRight" className="h-3.5 w-3.5" />
          </Link>
        </div>
      }
    >
      {state?.reason && (
        <div
          className="mb-5 flex items-start gap-3 rounded-lg border border-brand/30 bg-brand-soft px-3.5 py-3 text-sm text-brand-strong"
          role="status"
        >
          <Icon name="book" className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="leading-6">{state.reason}</span>
        </div>
      )}

      {state?.registered && (
        <div
          className="mb-5 flex items-start gap-3 rounded-lg border border-success/30 bg-success-soft px-3.5 py-3 text-sm text-success"
          role="status"
        >
          <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="leading-6">
            Account created successfully. Sign in with your new student account.
          </span>
        </div>
      )}

      {formError && (
        <div
          className="mb-5 flex items-start gap-3 rounded-lg border border-danger/30 bg-danger-soft px-3.5 py-3 text-sm text-danger"
          role="alert"
        >
          <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="leading-6">{formError}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        noValidate
        className="space-y-5"
        aria-busy={submitting}
      >
        <FormField
          id="login-email"
          label="Email address"
          type="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value)
            if (errors.email) {
              setErrors((current) => ({ ...current, email: undefined }))
            }
          }}
          onBlur={() =>
            setErrors((current) => ({ ...current, email: validateEmail(email) }))
          }
          error={errors.email}
          autoComplete="email"
          placeholder="you@college.edu"
          disabled={submitting}
          required
        />

        <PasswordField
          id="login-password"
          label="Password"
          value={password}
          onChange={(event) => {
            setPassword(event.target.value)
            if (errors.password) {
              setErrors((current) => ({ ...current, password: undefined }))
            }
          }}
          onBlur={() =>
            setErrors((current) => ({
              ...current,
              password: validateLoginPassword(password),
            }))
          }
          error={errors.password}
          autoComplete="current-password"
          placeholder="Enter your password"
          disabled={submitting}
          required
        />

        <Button
          type="submit"
          size="lg"
          disabled={submitting}
          className="w-full"
        >
          {submitting ? (
            <>
              <span
                className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white motion-reduce:animate-none"
                aria-hidden="true"
              />
              Signing in…
            </>
          ) : (
            <>
              Sign in
              <Icon name="arrow" className="h-4 w-4" />
            </>
          )}
        </Button>
      </form>

      <p className="mt-5 text-xs leading-5 text-ink-muted">
        Use the same email address you registered with. If you have trouble
        signing in, ask your department administrator for help.
      </p>
    </AuthLayout>
  )
}
