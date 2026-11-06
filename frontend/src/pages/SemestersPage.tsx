import { Link, useParams } from 'react-router-dom'
import { EmptyState, ErrorState } from '../components/AsyncState'
import { Icon } from '../components/Icons'
import PageHeader from '../components/PageHeader'
import Skeleton from '../components/Skeleton'
import { useApiQuery } from '../hooks/useApiQuery'
import { fetchBranch, fetchSemesters } from '../services/catalogueApi'
import type { Branch, Semester } from '../types/catalogue'

type BranchSemesters = {
  branch: Branch
  semesters: Semester[]
}

const cardClasses =
  'group flex h-full flex-col rounded-2xl border border-border bg-surface p-6 shadow-card transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-raised motion-reduce:transform-none motion-reduce:transition-none'

function SemesterGridSkeleton() {
  return (
    <div
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      role="status"
      aria-label="Loading semesters"
    >
      {Array.from({ length: 4 }).map((_, index) => (
        <div
          key={index}
          className="rounded-2xl border border-border bg-surface p-6 shadow-card"
        >
          <Skeleton className="h-11 w-11 rounded-xl" />
          <Skeleton className="mt-5 h-3 w-16" />
          <Skeleton className="mt-3 h-7 w-10" />
          <Skeleton className="mt-6 h-4 w-24" />
        </div>
      ))}
    </div>
  )
}

function SemesterBrowser({ branchId }: { branchId: number }) {
  const { data, error, loading, reload } = useApiQuery<BranchSemesters>(
    (signal) =>
      Promise.all([
        fetchBranch(branchId, signal),
        fetchSemesters(signal),
      ]).then(([branch, semesters]) => ({ branch, semesters })),
    [branchId],
  )

  return (
    <>
      <PageHeader
        eyebrow="Academic catalogue"
        title={data ? data.branch.name : 'Select a semester'}
        description={
          data
            ? `Choose a semester in ${data.branch.code} to see the subjects offered and the approved resources shared for them.`
            : 'Choose a semester to see the subjects offered in this branch.'
        }
        crumbs={[
          { label: 'Home', to: '/' },
          { label: 'Branches', to: '/branches' },
          { label: data?.branch.name ?? 'Branch' },
        ]}
      >
        <Link
          to="/branches"
          className="inline-flex items-center gap-2 rounded-lg border border-border-strong bg-surface px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-muted"
        >
          <Icon name="branch" className="h-4 w-4" />
          All branches
        </Link>
      </PageHeader>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        {loading && <SemesterGridSkeleton />}

        {!loading && error && (
          <ErrorState
            message={error}
            onRetry={reload}
            backTo="/branches"
            backLabel="Choose another branch"
          />
        )}

        {!loading && !error && data && data.semesters.length === 0 && (
          <EmptyState
            icon="calendar"
            title="No semesters configured yet"
            description="Semester records have not been set up yet. An administrator can add semesters to the catalogue, and they will appear here."
            action={
              <Link
                to="/branches"
                className="inline-flex items-center gap-2 rounded-lg border border-border-strong bg-surface px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-muted"
              >
                <Icon name="branch" className="h-4 w-4" />
                Back to branches
              </Link>
            }
          />
        )}

        {!loading && !error && data && data.semesters.length > 0 && (
          <>
            <div className="mb-6 flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-ink">
                  Choose a semester
                </h2>
                <p className="mt-1 text-sm text-ink-muted">
                  {data.branch.name} · {data.branch.code}
                </p>
              </div>
              <p className="text-sm text-ink-muted">
                <span className="font-medium text-ink">
                  {data.semesters.length}
                </span>{' '}
                {data.semesters.length === 1 ? 'semester' : 'semesters'}{' '}
                available
              </p>
            </div>

            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {data.semesters.map((semester) => (
                <li key={semester.id} className="min-w-0">
                  <Link
                    to={`/branches/${branchId}/semesters/${semester.id}`}
                    className={cardClasses}
                  >
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-brand/15 bg-brand-soft text-brand-strong">
                      <Icon name="calendar" className="h-5 w-5" />
                    </span>
                    <span className="mt-5 text-xs font-semibold tracking-[0.16em] text-ink-muted uppercase">
                      Semester
                    </span>
                    <span className="mt-1 font-serif text-3xl font-semibold text-ink">
                      {semester.number}
                    </span>
                    <span className="mt-auto flex items-center gap-1.5 pt-5 text-sm font-medium text-brand-strong">
                      View subjects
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

export default function SemestersPage() {
  const { branchId } = useParams()
  const parsed = Number(branchId)

  if (!Number.isInteger(parsed) || parsed < 1) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-20 sm:px-6 lg:px-8">
        <ErrorState
          message="That branch link is not valid. Choose a branch from the catalogue to continue."
          backTo="/branches"
          backLabel="Choose a branch"
        />
      </section>
    )
  }

  return <SemesterBrowser key={parsed} branchId={parsed} />
}
