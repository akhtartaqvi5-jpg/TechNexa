import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'

const publicLinks = [
  { label: 'Home', to: '/' },
  { label: 'Catalogue', to: '/branches' },
  { label: 'Repository', to: '/repository' },
]

const guestLinks = [
  { label: 'Roadmap', to: '/#roadmap' },
  { label: 'About', to: '/#about' },
]

const studentLinks = [
  { label: 'Upload', to: '/upload' },
  { label: 'Contributions', to: '/my-contributions' },
  { label: 'Library', to: '/my-library' },
]

export default function Navbar() {
  const { user, status, logout } = useAuth()
  const [loggingOut, setLoggingOut] = useState(false)

  const navLinks = [
    ...publicLinks,
    ...(status === 'authenticated' ? studentLinks : guestLinks),
    ...(user?.role === 'admin'
      ? [{ label: 'Moderation', to: '/admin/moderation' }]
      : []),
  ]

  const handleLogout = async () => {
    if (loggingOut) {
      return
    }

    setLoggingOut(true)
    try {
      await logout()
    } finally {
      setLoggingOut(false)
    }
  }

  const initial = user?.name.trim().charAt(0).toUpperCase() ?? ''

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-slate-950/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-md text-white"
            aria-label="TechNexa home"
          >
            <img src="/favicon.svg" alt="" className="h-8 w-8" />
            <span className="text-lg font-semibold tracking-tight">
              Tech<span className="text-cyan-400">Nexa</span>
            </span>
          </Link>
          <span className="hidden rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3 py-1 text-xs font-medium text-cyan-300 sm:inline-flex">
            Phase 4B–4C · Documents
          </span>
        </div>

        <nav aria-label="Main navigation" className="order-3 w-full md:order-2 md:w-auto">
          <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            {navLinks.map((link) => (
              <li key={link.to}>
                {link.to.includes('#') ? (
                  <Link
                    to={link.to}
                    className="rounded text-slate-400 transition-colors hover:text-white"
                  >
                    {link.label}
                  </Link>
                ) : (
                  <NavLink
                    to={link.to}
                    end={link.to === '/'}
                    className={({ isActive }) =>
                      isActive
                        ? 'rounded font-medium text-cyan-300'
                        : 'rounded text-slate-400 transition-colors hover:text-white'
                    }
                  >
                    {link.label}
                  </NavLink>
                )}
              </li>
            ))}
          </ul>
        </nav>

        <div className="order-2 flex items-center gap-2 md:order-3">
          {status === 'authenticated' && user ? (
            <>
              <span className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] py-1 pr-3 pl-1">
                <span
                  className="flex h-6 w-6 items-center justify-center rounded-full bg-cyan-400/15 text-xs font-semibold text-cyan-300"
                  aria-hidden="true"
                >
                  {initial}
                </span>
                <span className="flex flex-col leading-tight">
                  <span className="max-w-[9rem] truncate text-xs font-medium text-white sm:max-w-[12rem] sm:text-sm">
                    {user.name}
                  </span>
                  <span className="text-[10px] font-medium tracking-wide text-cyan-300 uppercase">
                    {user.role}
                  </span>
                </span>
              </span>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-white/30 hover:text-white disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
              >
                {loggingOut ? 'Signing out…' : 'Log out'}
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-300 transition-colors hover:text-white sm:text-sm"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="rounded-lg bg-cyan-400 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-300 sm:text-sm"
              >
                Create account
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
