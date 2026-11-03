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
      subtitle="Use the email and password you registered with to continue."
      footer={
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p>
            New to TechNexa?{' '}
            <Link
              to="/register"
              className="font-semibold text-cyan-300 transition-colors hover:text-cyan-200"
            >
              Create an account
            </Link>
          </p>
          <Link
            to="/"
            className="text-xs text-slate-500 transition-colors hover:text-slate-300"
          >
            Continue browsing
          </Link>
        </div>
      }
    >
      {state?.reason && (
        <div
          className="mb-5 rounded-lg border border-cyan-400/30 bg-cyan-400/10 px-3.5 py-3 text-sm text-cyan-100"
          role="status"
        >
          {state.reason}
        </div>
      )}

      {state?.registered && (
        <div
          className="mb-5 rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-3.5 py-3 text-sm text-emerald-200"
          role="status"
        >
          Account created successfully. Sign in with your new student account.
        </div>
      )}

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
          onBlur={() => setErrors((current) => ({ ...current, email: validateEmail(email) }))}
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
            setErrors((current) => ({ ...current, password: validateLoginPassword(password) }))
          }
          error={errors.password}
          autoComplete="current-password"
          placeholder="Enter your password"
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
              Signing in…
            </>
          ) : (
            'Sign in'
          )}
        </button>
      </form>

      <p className="mt-5 text-xs leading-5 text-slate-500">
        Your password is sent only to the TechNexa API and is never stored in
        the browser.
      </p>
    </AuthLayout>
  )
}
