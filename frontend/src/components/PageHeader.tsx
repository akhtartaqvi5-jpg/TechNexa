import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

export type Breadcrumb = {
  label: string
  to?: string
}

type PageHeaderProps = {
  eyebrow: string
  title: string
  description: string
  crumbs: Breadcrumb[]
  children?: ReactNode
}

export default function PageHeader({
  eyebrow,
  title,
  description,
  crumbs,
  children,
}: PageHeaderProps) {
  return (
    <section className="relative isolate overflow-hidden border-b border-white/10">
      <div className="hero-grid pointer-events-none absolute inset-0 -z-10" />
      <div className="hero-glow pointer-events-none absolute inset-0 -z-10" />

      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
            {crumbs.map((crumb, index) => (
              <li key={`${crumb.label}-${index}`} className="flex items-center gap-1.5">
                {index > 0 && (
                  <span aria-hidden="true" className="text-slate-600">
                    /
                  </span>
                )}
                {crumb.to ? (
                  <Link
                    to={crumb.to}
                    className="rounded transition-colors hover:text-cyan-300"
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span aria-current="page" className="text-slate-300">
                    {crumb.label}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </nav>

        <p className="mt-7 text-xs font-semibold tracking-[0.2em] text-cyan-400 uppercase">
          {eyebrow}
        </p>
        <h1 className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          {title}
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-slate-400">
          {description}
        </p>

        {children && <div className="mt-7">{children}</div>}
      </div>
    </section>
  )
}
