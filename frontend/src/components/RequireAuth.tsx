import type { ReactNode } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import AuthLoading from './AuthLoading'
import { useAuth } from '../hooks/useAuth'

type RequireAuthProps = {
  children: ReactNode
  admin?: boolean
  reason?: string
}

function AccessDenied() {
  return (
    <section className="mx-auto max-w-3xl px-4 py-20 sm:px-6 lg:px-8">
      <div
        className="rounded-2xl border border-rose-400/30 bg-rose-400/10 px-6 py-10 text-center"
        role="alert"
      >
        <p className="text-xs font-semibold tracking-[0.2em] text-rose-300 uppercase">
          Access denied
        </p>
        <h1 className="mt-3 text-2xl font-semibold text-white">
          Administrator access is required
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-rose-100/80">
          Student accounts cannot open moderation tools. The backend enforces
          this role check independently of the interface.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-200 transition-colors hover:border-white/30 hover:text-white"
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
