import { Link, useParams } from 'react-router-dom'
import { EmptyState, ErrorState, LoadingState } from '../components/AsyncState'
import { Icon } from '../components/Icons'
import PageHeader from '../components/PageHeader'
import { useApiQuery } from '../hooks/useApiQuery'
import { fetchBranch, fetchSemesters } from '../services/catalogueApi'
import type { Branch, Semester } from '../types/catalogue'

type BranchSemesters = {
  branch: Branch
  semesters: Semester[]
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
        eyebrow="Catalogue"
        title={data ? data.branch.name : 'Select a semester'}
        description={
          data
            ? `Choose a semester to see the subjects offered in ${data.branch.code}.`
            : 'Choose a semester to see the subjects offered in this branch.'
        }
        crumbs={[
          { label: 'Home', to: '/' },
          { label: 'Branches', to: '/branches' },
          { label: data?.branch.code ?? 'Branch' },
        ]}
      >
        <Link
          to="/branches"
          className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-200 transition-colors hover:border-white/30 hover:text-white"
        >
          <Icon name="branch" className="h-4 w-4" />
          All branches
        </Link>
      </PageHeader>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        {loading && <LoadingState label="Loading semesters…" />}

        {!loading && error && (
          <ErrorState message={error} onRetry={reload} />
        )}

        {!loading && !error && data && data.semesters.length === 0 && (
          <EmptyState
            icon="calendar"
            title="No semesters configured"
            description="Semester records have not been set up yet. An administrator can add semesters 1 through 8 to the catalogue."
          />
        )}

        {!loading && !error && data && data.semesters.length > 0 && (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {data.semesters.map((semester) => (
              <li key={semester.id}>
                <Link
                  to={`/branches/${branchId}/semesters/${semester.id}`}
                  className="group flex h-full flex-col rounded-2xl border border-white/10 bg-white/[0.03] p-6 transition-colors hover:border-cyan-400/40 hover:bg-cyan-400/[0.04]"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-slate-950 text-cyan-300">
                    <Icon name="calendar" className="h-5 w-5" />
                  </span>
                  <span className="mt-4 text-xs font-semibold tracking-[0.16em] text-slate-500 uppercase">
                    Semester
                  </span>
                  <span className="mt-1 text-2xl font-semibold text-white">
                    {semester.number}
                  </span>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-cyan-300">
                    View subjects
                    <Icon
                      name="chevronRight"
                      className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                    />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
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
          message="That branch link is not valid."
          backTo="/branches"
          backLabel="Choose a branch"
        />
      </section>
    )
  }

  return <SemesterBrowser key={parsed} branchId={parsed} />
}
