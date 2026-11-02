import { Link } from 'react-router-dom'
import { EmptyState, ErrorState, LoadingState } from '../components/AsyncState'
import { Icon } from '../components/Icons'
import PageHeader from '../components/PageHeader'
import { useApiQuery } from '../hooks/useApiQuery'
import { fetchBranches } from '../services/catalogueApi'

export default function BranchesPage() {
  const { data, error, loading, reload } = useApiQuery(fetchBranches, [])

  return (
    <>
      <PageHeader
        eyebrow="Catalogue"
        title="Choose your branch"
        description="Start with your engineering branch. Every branch opens onto its semesters, subjects, and approved study resources."
        crumbs={[{ label: 'Home', to: '/' }, { label: 'Branches' }]}
      >
        <Link
          to="/repository"
          className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-200 transition-colors hover:border-white/30 hover:text-white"
        >
          <Icon name="papers" className="h-4 w-4" />
          Browse the full repository
        </Link>
      </PageHeader>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        {loading && <LoadingState label="Loading branches…" />}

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
            title="No branches yet"
            description="An administrator has not added any engineering branches to the catalogue. Check back soon."
            action={
              <Link
                to="/repository"
                className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-200 transition-colors hover:border-white/30 hover:text-white"
              >
                Browse repository metadata
              </Link>
            }
          />
        )}

        {!loading && !error && data && data.length > 0 && (
          <>
            <div className="mb-6 flex items-center justify-between gap-4">
              <p className="text-sm text-slate-400">
                <span className="font-medium text-slate-200">{data.length}</span>{' '}
                {data.length === 1 ? 'branch' : 'branches'} available
              </p>
            </div>

            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.map((branch) => (
                <li key={branch.id}>
                  <Link
                    to={`/branches/${branch.id}`}
                    className="group flex h-full flex-col rounded-2xl border border-white/10 bg-white/[0.03] p-6 transition-colors hover:border-cyan-400/40 hover:bg-cyan-400/[0.04]"
                  >
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-slate-950 text-cyan-300">
                      <Icon name="branch" className="h-5 w-5" />
                    </span>
                    <span className="mt-4 text-xs font-semibold tracking-[0.16em] text-slate-500 uppercase">
                      {branch.code}
                    </span>
                    <span className="mt-1.5 text-base font-semibold text-white">
                      {branch.name}
                    </span>
                    <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-cyan-300">
                      View semesters
                      <Icon
                        name="chevronRight"
                        className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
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
