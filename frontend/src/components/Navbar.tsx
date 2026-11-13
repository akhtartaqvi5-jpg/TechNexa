import { useEffect, useRef, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useDemoMode } from '../hooks/useDemoMode'
import DropdownMenu from './DropdownMenu'
import { Icon } from './Icons'
import { buttonClasses } from './buttonStyles'

const publicLinks = [
  { label: 'Home', to: '/' },
  { label: 'Catalogue', to: '/branches' },
  { label: 'Repository', to: '/repository' },
]

const moreLinks = [
  { label: 'About', to: '/#about' },
  { label: 'How it works', to: '/#how-it-works' },
]

const studentLinks = [
  { label: 'Upload', to: '/upload' },
  { label: 'My contributions', to: '/my-contributions' },
  { label: 'My library', to: '/my-library' },
]

function navLinkClasses(isActive: boolean): string {
  return isActive
    ? 'rounded px-1 py-2 text-sm font-semibold text-brand-strong underline decoration-2 underline-offset-8'
    : 'rounded px-1 py-2 text-sm font-medium text-ink-muted transition-colors hover:text-ink'
}

export default function Navbar() {
  const { user, status, logout } = useAuth()
  const { demoMode } = useDemoMode()
  const [loggingOut, setLoggingOut] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const drawerRef = useRef<HTMLDivElement>(null)
  const drawerCloseRef = useRef<HTMLButtonElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)

  const isAuthenticated = status === 'authenticated' && Boolean(user)
  const initial = user?.name.trim().charAt(0).toUpperCase() ?? ''

  useEffect(() => {
    if (!menuOpen) {
      return
    }

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    drawerCloseRef.current?.focus()

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        menuButtonRef.current?.focus()
        return
      }

      if (event.key !== 'Tab' || !drawerRef.current) {
        return
      }

      const focusable = drawerRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )
      if (focusable.length === 0) {
        return
      }

      const first = focusable[0]
      const last = focusable[focusable.length - 1]

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [menuOpen])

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

  const accountItems = [
    ...studentLinks.map((link) => ({ label: link.label, to: link.to })),
    ...(user?.role === 'admin'
      ? [{ label: 'Moderation', to: '/admin/moderation' }]
      : []),
    { label: loggingOut ? 'Signing out…' : 'Sign out', onClick: handleLogout, tone: 'danger' as const },
  ]

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-surface">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:h-[4.5rem] lg:px-8">
        <Link
          to="/"
          className="flex items-center gap-2.5 rounded-md text-ink"
          aria-label="TechNexa home"
        >
          <img src="/favicon.svg" alt="" className="h-8 w-8" />
          <span className="font-serif text-xl font-semibold tracking-tight">
            Tech<span className="text-brand-strong">Nexa</span>
          </span>
        </Link>

        <nav aria-label="Main navigation" className="hidden lg:block">
          <ul className="flex items-center gap-6">
            {publicLinks.map((link) => (
              <li key={link.to}>
                <NavLink
                  to={link.to}
                  end={link.to === '/'}
                  className={({ isActive }) => navLinkClasses(isActive)}
                >
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          {demoMode ? (
            <span className="rounded-full border border-accent/30 bg-accent-soft px-3 py-1 text-xs font-semibold text-accent-ink">
              Read-only demo
            </span>
          ) : isAuthenticated && user ? (
            <>
              <Link
                to="/upload"
                className={buttonClasses({ variant: 'primary', size: 'sm' })}
              >
                <Icon name="upload" className="h-4 w-4" />
                Share
              </Link>
              <DropdownMenu
                label="Account menu"
                trigger={
                  <span className="flex items-center gap-2 rounded-full border border-border bg-surface py-1 pr-2.5 pl-1">
                    <span
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand-strong"
                      aria-hidden="true"
                    >
                      {initial}
                    </span>
                    <span className="max-w-[9rem] truncate text-sm font-medium text-ink">
                      {user.name}
                    </span>
                    <Icon
                      name="chevronDown"
                      className="h-3.5 w-3.5 text-ink-subtle"
                    />
                  </span>
                }
                items={accountItems}
              />
            </>
          ) : (
            <>
              <Link
                to="/login"
                className={buttonClasses({ variant: 'ghost', size: 'sm' })}
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className={buttonClasses({ variant: 'primary', size: 'sm' })}
              >
                Create account
              </Link>
            </>
          )}
        </div>

        <button
          ref={menuButtonRef}
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
          className="flex h-11 w-11 items-center justify-center rounded-lg border border-border text-ink transition-colors hover:bg-surface-muted lg:hidden"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
        >
          <Icon name={menuOpen ? 'close' : 'menu'} className="h-5 w-5" />
        </button>
      </div>

      {menuOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-ink/40"
            onClick={() => setMenuOpen(false)}
            aria-label="Close navigation menu"
            tabIndex={-1}
          />
          <div
            ref={drawerRef}
            id="mobile-navigation"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            className="absolute inset-y-0 right-0 flex w-[min(22rem,calc(100%-3rem))] flex-col overflow-y-auto border-l border-border bg-canvas shadow-raised"
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <span className="font-serif text-lg font-semibold text-ink">
                Menu
              </span>
              <button
                type="button"
                ref={drawerCloseRef}
                onClick={() => {
                  setMenuOpen(false)
                  menuButtonRef.current?.focus()
                }}
                className="flex h-11 w-11 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
                aria-label="Close navigation menu"
              >
                <Icon name="close" className="h-5 w-5" />
              </button>
            </div>

            {!demoMode && isAuthenticated && user && (
              <div className="border-b border-border px-5 py-4">
                <p className="text-sm font-semibold text-ink">{user.name}</p>
                <p className="mt-0.5 truncate text-xs text-ink-muted">
                  {user.email}
                </p>
                <p className="mt-1 text-xs font-medium tracking-wide text-brand-strong uppercase">
                  {user.role}
                </p>
              </div>
            )}

            {demoMode && (
              <div className="border-b border-border bg-accent-soft px-5 py-4">
                <p className="text-sm font-semibold text-accent-ink">
                  Read-only demonstration
                </p>
                <p className="mt-1 text-xs leading-5 text-accent-ink">
                  Accounts, uploads, private libraries and processing are
                  disabled.
                </p>
              </div>
            )}

            <nav aria-label="Mobile navigation" className="flex-1 px-3 py-4">
              <ul className="space-y-1">
                {[...publicLinks, ...moreLinks].map((link) => (
                  <li key={link.to}>
                    {link.to.includes('#') ? (
                      <Link
                        to={link.to}
                        onClick={() => setMenuOpen(false)}
                        className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-ink transition-colors hover:bg-surface-muted"
                      >
                        {link.label}
                      </Link>
                    ) : (
                      <NavLink
                        to={link.to}
                        end={link.to === '/'}
                        onClick={() => setMenuOpen(false)}
                        className={({ isActive }) =>
                          `flex min-h-11 items-center rounded-lg px-3 text-sm font-medium transition-colors ${
                            isActive
                              ? 'bg-brand-soft text-brand-strong'
                              : 'text-ink hover:bg-surface-muted'
                          }`
                        }
                      >
                        {link.label}
                      </NavLink>
                    )}
                  </li>
                ))}
              </ul>

              {!demoMode && isAuthenticated && (
                <>
                  <p className="mt-6 px-3 text-xs font-semibold tracking-[0.14em] text-ink-subtle uppercase">
                    Your account
                  </p>
                  <ul className="mt-2 space-y-1">
                    {studentLinks.map((link) => (
                      <li key={link.to}>
                        <NavLink
                          to={link.to}
                          onClick={() => setMenuOpen(false)}
                          className={({ isActive }) =>
                            `flex min-h-11 items-center rounded-lg px-3 text-sm font-medium transition-colors ${
                              isActive
                                ? 'bg-brand-soft text-brand-strong'
                                : 'text-ink hover:bg-surface-muted'
                            }`
                          }
                        >
                          {link.label}
                        </NavLink>
                      </li>
                    ))}
                    {user?.role === 'admin' && (
                      <li>
                        <NavLink
                          to="/admin/moderation"
                          onClick={() => setMenuOpen(false)}
                          className={({ isActive }) =>
                            `flex min-h-11 items-center rounded-lg px-3 text-sm font-medium transition-colors ${
                              isActive
                                ? 'bg-brand-soft text-brand-strong'
                                : 'text-ink hover:bg-surface-muted'
                            }`
                          }
                        >
                          Moderation
                        </NavLink>
                      </li>
                    )}
                  </ul>
                </>
              )}
            </nav>

            <div className="border-t border-border p-4">
              {demoMode ? (
                <p className="text-xs leading-5 text-ink-muted">
                  Sign-in and registration are unavailable in this read-only
                  demonstration.
                </p>
              ) : isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false)
                    void handleLogout()
                  }}
                  disabled={loggingOut}
                  className={buttonClasses({
                    variant: 'secondary',
                    size: 'md',
                    className: 'w-full',
                  })}
                >
                  <Icon name="logout" className="h-4 w-4" />
                  {loggingOut ? 'Signing out…' : 'Sign out'}
                </button>
              ) : (
                <div className="flex flex-col gap-2">
                  <Link
                    to="/login"
                    onClick={() => setMenuOpen(false)}
                    className={buttonClasses({
                      variant: 'secondary',
                      size: 'md',
                      className: 'w-full',
                    })}
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMenuOpen(false)}
                    className={buttonClasses({
                      variant: 'primary',
                      size: 'md',
                      className: 'w-full',
                    })}
                  >
                    Create account
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  )
}
