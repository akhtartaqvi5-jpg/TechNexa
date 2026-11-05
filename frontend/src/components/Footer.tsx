import { Link } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'

const year = new Date().getFullYear()

export default function Footer() {
  const { user, status } = useAuth()
  const isAuthenticated = status === 'authenticated' && Boolean(user)

  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Link
              to="/"
              className="font-serif text-lg font-semibold tracking-tight text-ink"
            >
              Tech<span className="text-brand-strong">Nexa</span>
            </Link>
            <p className="mt-2 max-w-xs text-sm leading-6 text-ink-muted">
              A shared study library for engineering students. Find papers,
              notes and the subject material you need.
            </p>
            <p className="mt-3 text-sm font-medium text-brand-strong">
              Smarter Preparation. Stronger Engineering.
            </p>
          </div>

          <nav aria-label="Browse links">
            <h2 className="text-xs font-semibold tracking-[0.14em] text-ink-subtle uppercase">
              Browse
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link
                  to="/branches"
                  className="rounded text-ink-muted transition-colors hover:text-brand-strong"
                >
                  Catalogue
                </Link>
              </li>
              <li>
                <Link
                  to="/repository"
                  className="rounded text-ink-muted transition-colors hover:text-brand-strong"
                >
                  Repository
                </Link>
              </li>
              <li>
                <Link
                  to="/#about"
                  className="rounded text-ink-muted transition-colors hover:text-brand-strong"
                >
                  About TechNexa
                </Link>
              </li>
              <li>
                <Link
                  to="/#how-it-works"
                  className="rounded text-ink-muted transition-colors hover:text-brand-strong"
                >
                  How TechNexa helps
                </Link>
              </li>
            </ul>
          </nav>

          <nav aria-label="Account links">
            <h2 className="text-xs font-semibold tracking-[0.14em] text-ink-subtle uppercase">
              Your account
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              {isAuthenticated ? (
                <>
                  <li>
                    <Link
                      to="/upload"
                      className="rounded text-ink-muted transition-colors hover:text-brand-strong"
                    >
                      Share a resource
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/my-contributions"
                      className="rounded text-ink-muted transition-colors hover:text-brand-strong"
                    >
                      My contributions
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/my-library"
                      className="rounded text-ink-muted transition-colors hover:text-brand-strong"
                    >
                      My library
                    </Link>
                  </li>
                  {user?.role === 'admin' && (
                    <li>
                      <Link
                        to="/admin/moderation"
                        className="rounded text-ink-muted transition-colors hover:text-brand-strong"
                      >
                        Moderation
                      </Link>
                    </li>
                  )}
                </>
              ) : (
                <>
                  <li>
                    <Link
                      to="/login"
                      className="rounded text-ink-muted transition-colors hover:text-brand-strong"
                    >
                      Sign in
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/register"
                      className="rounded text-ink-muted transition-colors hover:text-brand-strong"
                    >
                      Create account
                    </Link>
                  </li>
                </>
              )}
            </ul>
          </nav>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-border pt-6 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} TechNexa</p>
          <p>Built by students, for students.</p>
        </div>
      </div>
    </footer>
  )
}
