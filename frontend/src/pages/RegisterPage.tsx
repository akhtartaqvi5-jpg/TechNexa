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

type Requirement = {
  label: string
  met: boolean
}

function RequirementList({ requirements }: { requirements: Requirement[] }) {
  return (
    <ul
      className="mt-2 grid gap-1.5 sm:grid-cols-2"
      aria-label="Password requirements"
    >
      {requirements.map((requirement) => (
        <li
          key={requirement.label}
          className={`flex items-center gap-1.5 text-xs ${
            requirement.met ? 'text-success' : 'text-ink-muted'
          }`}
        >
          <Icon
            name={requirement.met ? 'check' : 'close'}
            className="h-3.5 w-3.5 shrink-0"
          />
          {requirement.label}
        </li>
      ))}
    </ul>
  )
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

  const passwordRequirements: Requirement[] = [
    { label: 'At least 8 characters', met: password.length >= 8 },
    { label: 'One letter', met: /[A-Za-z]/.test(password) },
    { label: 'One number', met: /\d/.test(password) },
    {
      label: 'Passwords match',
      met: confirmPassword.length > 0 && password === confirmPassword,
    },
  ]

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
      subtitle="Register with your name, email address, and a password to start saving and sharing study resources."
      footer={
        <p>
          Already have an account?{' '}
          <Link
            to="/login"
            state={{ from: state?.from, reason: state?.reason }}
            className="font-semibold text-brand-strong underline decoration-brand/30 underline-offset-4 transition-colors hover:text-brand hover:decoration-brand"
          >
            Sign in
          </Link>
        </p>
      }
    >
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
          id="register-name"
          label="Full name"
          value={name}
          onChange={(event) => {
            setName(event.target.value)
            if (errors.name) {
              setErrors((current) => ({ ...current, name: undefined }))
            }
          }}
          onBlur={() =>
            setErrors((current) => ({ ...current, name: validateName(name) }))
          }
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
          onBlur={() =>
            setErrors((current) => ({
              ...current,
              email: validateEmail(email),
            }))
          }
          error={errors.email}
          autoComplete="email"
          placeholder="you@college.edu"
          disabled={submitting}
          required
        />

        <div>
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
              setErrors((current) => ({
                ...current,
                password: validatePassword(password),
              }))
            }
            error={errors.password}
            autoComplete="new-password"
            placeholder="Create a password"
            disabled={submitting}
            required
          />
          <RequirementList requirements={passwordRequirements} />
        </div>

        <PasswordField
          id="register-confirm-password"
          label="Confirm password"
          value={confirmPassword}
          onChange={(event) => {
            setConfirmPassword(event.target.value)
            if (errors.confirmPassword) {
              setErrors((current) => ({
                ...current,
                confirmPassword: undefined,
              }))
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
              Creating account…
            </>
          ) : (
            <>
              Create student account
              <Icon name="arrow" className="h-4 w-4" />
            </>
          )}
        </Button>
      </form>

      <p className="mt-5 text-xs leading-5 text-ink-muted">
        This form creates a student account. Administrator accounts are managed
        separately.
      </p>
    </AuthLayout>
  )
}
