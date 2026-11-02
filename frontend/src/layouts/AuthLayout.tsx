import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../components/Icons'
import type { IconName } from '../components/Icons'

const year = new Date().getFullYear()

const highlights: { icon: IconName; title: string; description: string }[] = [
  {
    icon: 'papers',
    title: 'Organized preparation',
    description: 'PYQs and notes arranged by branch, semester, and subject.',
  },
  {
    icon: 'search',
    title: 'Focused discovery',
    description: 'Find the exact topic or question you need without the clutter.',
  },
  {
    icon: 'answers',
    title: 'Grounded answers',
    description: 'Study material you can trust, with sources you can trace.',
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
    <div className="relative isolate flex min-h-screen flex-col overflow-hidden">
      <div className="hero-grid pointer-events-none absolute inset-0 -z-10" />
      <div className="hero-glow pointer-events-none absolute inset-0 -z-10" />

      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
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

          <Link
            to="/"
            className="rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-white/30 hover:text-white sm:text-sm"
          >
            Back to home
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <div className="grid w-full gap-12 lg:grid-cols-[1fr_1.05fr] lg:items-center">
          <section className="hidden lg:block" aria-label="About TechNexa">
            <span className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3 py-1 text-xs font-medium text-cyan-300">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
              Phase 3 · Student accounts
            </span>

            <h2 className="mt-6 max-w-lg text-4xl font-semibold tracking-tight text-white">
              Everything you need to prepare, in one focused workspace.
            </h2>

            <p className="mt-4 max-w-md text-base leading-7 text-slate-400">
              Smarter Preparation. Stronger Engineering. Create your student
              account to keep your TechNexa experience consistent across
              sessions.
            </p>

            <ul className="mt-9 space-y-5">
              {highlights.map((item) => (
                <li key={item.title} className="flex items-start gap-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-slate-900 text-cyan-300">
                    <Icon name={item.icon} className="h-5 w-5" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-white">
                      {item.title}
                    </span>
                    <span className="mt-1 block max-w-sm text-sm leading-6 text-slate-400">
                      {item.description}
                    </span>
                  </span>
                </li>
              ))}
            </ul>

            <p className="mt-9 max-w-md rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-xs leading-5 text-slate-400">
              You can keep browsing the homepage and platform preview without an
              account. Sign in only when you want an authenticated session.
            </p>
          </section>

          <section className="mx-auto w-full max-w-xl lg:mx-0 lg:max-w-none">
            <div className="rounded-3xl border border-white/10 bg-slate-900/70 p-6 shadow-2xl shadow-indigo-950/40 backdrop-blur sm:p-8">
              <p className="text-xs font-semibold tracking-[0.2em] text-cyan-400 uppercase">
                {eyebrow}
              </p>
              <h1 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                {title}
              </h1>
              <p className="mt-2 text-sm leading-6 text-slate-400">{subtitle}</p>

              <div className="mt-7">{children}</div>

              <div className="mt-7 border-t border-white/10 pt-5 text-sm text-slate-400">
                {footer}
              </div>
            </div>

            <p className="mt-5 text-center text-xs leading-5 text-slate-500 lg:hidden">
              Smarter Preparation. Stronger Engineering.
            </p>
          </section>
        </div>
      </main>

      <footer className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>© {year} TechNexa</p>
          <p>Built with React, FastAPI, and SQLite.</p>
        </div>
      </footer>
    </div>
  )
}
