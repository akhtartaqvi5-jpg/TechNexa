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
    <section className="border-b border-border bg-canvas">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
            {crumbs.map((crumb, index) => {
              const isLast = index === crumbs.length - 1

              return (
                <li
                  key={`${crumb.label}-${index}`}
                  className="flex min-w-0 items-center gap-1.5"
                >
                  {index > 0 && (
                    <span aria-hidden="true" className="text-ink-subtle">
                      /
                    </span>
                  )}
                  {crumb.to && !isLast ? (
                    <Link
                      to={crumb.to}
                      className="inline-block max-w-[16rem] truncate rounded py-1 transition-colors hover:text-brand-strong"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span
                      aria-current={isLast ? 'page' : undefined}
                      className="max-w-[20rem] truncate text-ink"
                      title={crumb.label}
                    >
                      {crumb.label}
                    </span>
                  )}
                </li>
              )
            })}
          </ol>
        </nav>

        <p className="mt-7 text-xs font-semibold tracking-[0.16em] text-brand-strong uppercase">
          {eyebrow}
        </p>
        <h1 className="mt-3 max-w-3xl font-serif text-3xl leading-tight font-semibold tracking-tight text-ink sm:text-4xl lg:text-[2.75rem]">
          {title}
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-ink-muted">
          {description}
        </p>

        {children && <div className="mt-7">{children}</div>}
      </div>
    </section>
  )
}
