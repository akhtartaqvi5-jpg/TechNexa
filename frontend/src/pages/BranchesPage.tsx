import { Link } from 'react-router-dom'
import { EmptyState, ErrorState } from '../components/AsyncState'
import { Icon } from '../components/Icons'
import PageHeader from '../components/PageHeader'
import { CardGridSkeleton } from '../components/Skeleton'
import { useApiQuery } from '../hooks/useApiQuery'
import { fetchBranches } from '../services/catalogueApi'

const cardClasses =
  'group flex h-full flex-col rounded-2xl border border-border bg-surface p-6 shadow-card transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-raised motion-reduce:transform-none motion-reduce:transition-none'

export default function BranchesPage() {
  const { data, error, loading, reload } = useApiQuery(fetchBranches, [])

  return (
    <>
      <PageHeader
        eyebrow="Academic catalogue"
        title="Choose your branch"
        description="Start with your engineering branch. From there, pick your semester, open a subject, and find the notes and previous year papers shared for it."
        crumbs={[{ label: 'Home', to: '/' }, { label: 'Branches' }]}
      >
        <Link
          to="/repository"
          className="inline-flex items-center gap-2 rounded-lg border border-border-strong bg-surface px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-muted"
        >
          <Icon name="papers" className="h-4 w-4" />
          Browse all resources
        </Link>
      </PageHeader>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        {loading && <CardGridSkeleton count={6} />}

        {!loading && error && (
          <ErrorState
            message={error}
            onRetry={reload}
            backTo="/"
            backLabel="Back to home"
          />
        )}

        {!loading && !error && data && data.length === 0 && (
          <EmptyState
            icon="branch"
            title="No branches in the catalogue yet"
            description="An administrator has not added any engineering branches yet. You can still browse approved resources in the repository."
            action={
              <Link
                to="/repository"
                className="inline-flex items-center gap-2 rounded-lg border border-border-strong bg-surface px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-muted"
              >
                <Icon name="papers" className="h-4 w-4" />
                Open the repository
              </Link>
            }
          />
        )}

        {!loading && !error && data && data.length > 0 && (
          <>
            <div className="mb-6 flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-ink">
                  Engineering branches
                </h2>
                <p className="mt-1 text-sm text-ink-muted">
                  Select the branch you are studying to continue.
                </p>
              </div>
              <p className="text-sm text-ink-muted">
                <span className="font-medium text-ink">{data.length}</span>{' '}
                {data.length === 1 ? 'branch' : 'branches'} available
              </p>
            </div>

            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.map((branch) => (
                <li key={branch.id} className="min-w-0">
                  <Link to={`/branches/${branch.id}`} className={cardClasses}>
                    <div className="flex items-start justify-between gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-brand/15 bg-brand-soft text-brand-strong">
                        <Icon name="branch" className="h-5 w-5" />
                      </span>
                      <span className="flex h-8 w-8 items-center justify-center rounded-full border border-border text-ink-muted transition-colors group-hover:border-brand/30 group-hover:text-brand-strong">
                        <Icon
                          name="chevronRight"
                          className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:transform-none"
                        />
                      </span>
                    </div>

                    <span className="mt-5 text-xs font-semibold tracking-[0.16em] text-brand-strong uppercase">
                      {branch.code}
                    </span>
                    <h3 className="mt-1.5 text-base leading-snug font-semibold text-ink">
                      {branch.name}
                    </h3>

                    <span className="mt-auto flex items-center gap-1.5 pt-5 text-sm font-medium text-brand-strong">
                      Explore semesters
                      <Icon
                        name="arrow"
                        className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:transform-none"
                      />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </>
  )
}
