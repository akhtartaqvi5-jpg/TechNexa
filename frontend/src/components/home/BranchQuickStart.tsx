import { Link } from 'react-router-dom'
import { Icon } from '../Icons'
import Skeleton from '../Skeleton'
import { buttonClasses } from '../buttonStyles'
import { useApiQuery } from '../../hooks/useApiQuery'
import { fetchBranches } from '../../services/catalogueApi'
import type { Branch } from '../../types/catalogue'

const PREVIEW_COUNT = 4

export default function BranchQuickStart() {
  const { data, error, loading, reload } = useApiQuery<Branch[]>(
    (signal) => fetchBranches(signal),
    [],
  )

  const branches = data?.slice(0, PREVIEW_COUNT) ?? []

  return (
    <aside className="min-w-0 rounded-3xl border border-border bg-surface p-6 shadow-card sm:p-7">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.16em] text-brand-strong uppercase">
            Quick start
          </p>
          <h2 className="mt-2 font-serif text-2xl font-semibold tracking-tight text-ink">
            Start with your branch
          </h2>
          <p className="mt-2 text-sm leading-6 text-ink-muted">
            Pick a branch to find its semesters, subjects and study resources.
          </p>
        </div>
        <span
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-brand/20 bg-brand-soft text-brand-strong"
          aria-hidden="true"
        >
          <Icon name="branch" className="h-5 w-5" />
        </span>
      </div>

      <div className="mt-5">
        {loading && (
          <div className="space-y-2" role="status" aria-label="Loading branches">
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={index}
                className="flex items-center gap-3 rounded-xl border border-border px-3.5 py-3"
              >
                <Skeleton className="h-8 w-12 rounded-md" />
                <Skeleton className="h-4 flex-1" />
              </div>
            ))}
          </div>
        )}

        {!loading && error && (
          <div
            className="rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger"
            role="alert"
          >
            <p>{error}</p>
            <button
              type="button"
              onClick={reload}
              className="mt-2 rounded text-xs font-semibold underline decoration-danger/40 underline-offset-2 transition-colors hover:text-ink"
            >
              Try again
            </button>
          </div>
        )}

        {!loading && !error && data && data.length === 0 && (
          <p className="rounded-xl border border-dashed border-border-strong px-4 py-5 text-sm leading-6 text-ink-muted">
            The catalogue is being set up. Check back soon for branches and
            subjects.
          </p>
        )}

        {!loading && !error && branches.length > 0 && (
          <ul className="space-y-2">
            {branches.map((branch) => (
              <li key={branch.id}>
                <Link
                  to={`/branches/${branch.id}`}
                  className="group flex items-center gap-3 rounded-xl border border-border bg-canvas px-3.5 py-3 transition-colors hover:border-brand/40 hover:bg-surface-muted focus-visible:bg-surface-muted"
                >
                  <span className="flex h-8 min-w-12 items-center justify-center rounded-md border border-border bg-surface px-1.5 text-[11px] font-semibold tracking-wide text-ink-muted">
                    {branch.code}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink transition-colors group-hover:text-brand-strong">
                    {branch.name}
                  </span>
                  <Icon
                    name="chevronRight"
                    className="h-4 w-4 shrink-0 text-ink-subtle transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transform-none"
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Link
        to="/branches"
        className={buttonClasses({
          variant: 'secondary',
          size: 'sm',
          className: 'mt-5 w-full',
        })}
      >
        Browse the full catalogue
        <Icon name="arrow" className="h-3.5 w-3.5" />
      </Link>
    </aside>
  )
}
