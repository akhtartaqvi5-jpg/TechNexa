import type { ReactNode } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import AuthLoading from './AuthLoading'
import { useAuth } from '../hooks/useAuth'
import { buttonClasses } from './buttonStyles'

type RequireAuthProps = {
  children: ReactNode
  admin?: boolean
  reason?: string
}

function AccessDenied() {
  return (
    <section className="mx-auto max-w-3xl px-4 py-20 sm:px-6 lg:px-8">
      <div
        className="rounded-2xl border border-danger/30 bg-danger-soft px-6 py-10 text-center"
        role="alert"
      >
        <p className="text-xs font-semibold tracking-[0.16em] text-danger uppercase">
          Access denied
        </p>
        <h1 className="mt-3 text-2xl font-semibold text-ink">
          Administrator access is required
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-ink-muted">
          Student accounts cannot open moderation tools. If you think this is a
          mistake, contact the administrator who manages your account.
        </p>
        <Link
          to="/"
          className={buttonClasses({
            variant: 'secondary',
            size: 'md',
            className: 'mt-6',
          })}
        >
          Back to home
        </Link>
      </div>
    </section>
  )
}

export default function RequireAuth({
  children,
  admin = false,
  reason = 'Please sign in to continue.',
}: RequireAuthProps) {
  const { user, status } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return <AuthLoading />
  }

  if (status !== 'authenticated' || !user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: {
            pathname: location.pathname,
            search: location.search,
            hash: location.hash,
          },
          reason,
        }}
      />
    )
  }

  if (admin && user.role !== 'admin') {
    return <AccessDenied />
  }

  return <>{children}</>
}
