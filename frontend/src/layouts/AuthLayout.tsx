import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../components/Icons'
import type { IconName } from '../components/Icons'

const year = new Date().getFullYear()

const highlights: { icon: IconName; title: string; description: string }[] = [
  {
    icon: 'papers',
    title: 'Organized preparation',
    description: 'Papers and notes arranged by branch, semester, and subject.',
  },
  {
    icon: 'search',
    title: 'Focused discovery',
    description: 'Search resource titles or browse the catalogue without the clutter.',
  },
  {
    icon: 'book',
    title: 'Your own space',
    description: 'Track what you share and keep private study files to yourself.',
  },
]

type AuthLayoutProps = {
  eyebrow: string
  title: string
  subtitle: string
  children: ReactNode
  footer: ReactNode
}

export default function AuthLayout({
  eyebrow,
  title,
  subtitle,
  children,
  footer,
}: AuthLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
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

          <Link
            to="/"
            className="rounded-lg border border-border-strong bg-surface px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:bg-surface-muted sm:text-sm"
          >
            Back to home
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <div className="grid w-full gap-12 lg:grid-cols-[1fr_1.05fr] lg:items-center">
          <section className="hidden lg:block" aria-label="About TechNexa">
            <p className="inline-flex items-center gap-2 rounded-full border border-brand/20 bg-brand-soft px-3 py-1 text-xs font-medium text-brand-strong">
              <span className="h-1.5 w-1.5 rounded-full bg-brand" />
              Built by students, for students
            </p>

            <h2 className="mt-6 max-w-lg font-serif text-4xl leading-tight font-semibold tracking-tight text-ink">
              A calmer place to prepare for exams.
            </h2>

            <p className="mt-4 max-w-md text-base leading-7 text-ink-muted">
              Find previous year papers and study notes, keep your own files
              organized, and share material that helps another student.
            </p>

            <ul className="mt-9 space-y-5">
              {highlights.map((item) => (
                <li key={item.title} className="flex items-start gap-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-brand/20 bg-brand-soft text-brand-strong">
                    <Icon name={item.icon} className="h-5 w-5" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-ink">
                      {item.title}
                    </span>
                    <span className="mt-1 block max-w-sm text-sm leading-6 text-ink-muted">
                      {item.description}
                    </span>
                  </span>
                </li>
              ))}
            </ul>

            <p className="mt-9 max-w-md rounded-xl border border-border bg-surface px-4 py-3 text-xs leading-5 text-ink-muted">
              You can browse the catalogue and preview approved resources
              without an account. Sign in when you want to download, upload, or
              open your library.
            </p>
          </section>

          <section className="mx-auto w-full max-w-xl lg:mx-0 lg:max-w-none">
            <div className="rounded-2xl border border-border bg-surface p-6 shadow-card sm:p-8">
              <p className="text-xs font-semibold tracking-[0.16em] text-brand-strong uppercase">
                {eyebrow}
              </p>
              <h1 className="mt-3 font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                {title}
              </h1>
              <p className="mt-2 text-sm leading-6 text-ink-muted">{subtitle}</p>

              <div className="mt-7">{children}</div>

              <div className="mt-7 border-t border-border pt-5 text-sm text-ink-muted">
                {footer}
              </div>
            </div>

            <p className="mt-5 text-center text-xs leading-5 text-ink-muted lg:hidden">
              Smarter Preparation. Stronger Engineering.
            </p>
          </section>
        </div>
      </main>

      <footer className="border-t border-border bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>© {year} TechNexa</p>
          <p>Built by students, for students.</p>
        </div>
      </footer>
    </div>
  )
}
