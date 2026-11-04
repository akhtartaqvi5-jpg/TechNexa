import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { EmptyState, ErrorState, LoadingState } from '../components/AsyncState'
import { Icon } from '../components/Icons'
import PageHeader from '../components/PageHeader'
import Pagination from '../components/Pagination'
import { useApiQuery } from '../hooks/useApiQuery'
import { fetchSubjects } from '../services/catalogueApi'
import type { Paginated, Subject } from '../types/catalogue'

const PAGE_SIZE = 12

type SubjectResultsProps = {
  branchId: number
  semesterId: number
  q: string
  page: number
  onPageChange: (page: number) => void
}

function SubjectResults({
  branchId,
  semesterId,
  q,
  page,
  onPageChange,
}: SubjectResultsProps) {
  const { data, error, loading, reload } = useApiQuery<Paginated<Subject>>(
    (signal) =>
      fetchSubjects(
        {
          branchId,
          semesterId,
          q: q || undefined,
          page,
          pageSize: PAGE_SIZE,
        },
        signal,
      ),
    [branchId, semesterId, q, page],
  )

  if (loading) {
    return <LoadingState label="Loading subjects…" />
  }

  if (error) {
    return <ErrorState message={error} onRetry={reload} />
  }

  if (!data || data.items.length === 0) {
    return (
      <EmptyState
        icon="book"
        title={q ? 'No matching subjects' : 'No subjects yet'}
        description={
          q
            ? `No subject matches “${q}”. Try a different name or code.`
            : 'No subjects have been added for this branch and semester yet. An administrator can add them to the catalogue.'
        }
        action={
          q ? undefined : (
            <Link
              to="/repository"
              className="inline-flex items-center gap-2 rounded-lg border border-border-strong bg-surface px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-muted"
            >
              Browse repository metadata
            </Link>
          )
        }
      />
    )
  }

  return (
    <>
      <p className="mb-5 text-sm text-ink-muted">
        <span className="font-medium text-ink">{data.total}</span>{' '}
        {data.total === 1 ? 'subject' : 'subjects'} found
      </p>

      <ul className="grid gap-4 sm:grid-cols-2">
        {data.items.map((subject) => (
          <li key={subject.id}>
            <Link
              to={`/subjects/${subject.id}`}
              className="group flex h-full flex-col rounded-2xl border border-border bg-surface p-5 transition-colors hover:border-brand/40 hover:bg-brand-soft"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-brand-strong">
                  <Icon name="book" className="h-4.5 w-4.5" />
                </span>
                <span className="rounded-full border border-border bg-surface-muted px-2.5 py-1 text-[11px] font-medium text-ink-muted">
                  {subject.code}
                </span>
              </div>

              <h2 className="mt-4 text-base font-semibold text-ink">
                {subject.name}
              </h2>
              <p className="mt-1.5 text-sm text-ink-muted">
                {subject.branch.name} · Semester {subject.semester.number}
              </p>

              <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-brand-strong">
                View subject
                <Icon
                  name="chevronRight"
                  className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                />
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <Pagination
        page={data.page}
        total={data.total}
        pageSize={data.page_size}
        onPageChange={onPageChange}
      />
    </>
  )
}

export default function SubjectsPage() {
  const { branchId, semesterId } = useParams()
  const parsedBranch = Number(branchId)
  const parsedSemester = Number(semesterId)

  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)

  if (
    !Number.isInteger(parsedBranch) ||
    parsedBranch < 1 ||
    !Number.isInteger(parsedSemester) ||
    parsedSemester < 1
  ) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-20 sm:px-6 lg:px-8">
        <ErrorState
          message="That semester link is not valid."
          backTo="/branches"
          backLabel="Choose a branch"
        />
      </section>
    )
  }

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setQ(search.trim())
    setPage(1)
  }

  const clearSearch = () => {
    setSearch('')
    setQ('')
    setPage(1)
  }

  return (
    <>
      <PageHeader
        eyebrow="Catalogue"
        title="Browse subjects"
        description="Search the subject catalogue or pick from the list. Open a subject to see its approved notes and previous year papers."
        crumbs={[
          { label: 'Home', to: '/' },
          { label: 'Branches', to: '/branches' },
          { label: 'Semesters', to: `/branches/${parsedBranch}` },
          { label: 'Subjects' },
        ]}
      >
        <form
          onSubmit={handleSearch}
          className="flex w-full max-w-xl flex-col gap-2 sm:flex-row"
          role="search"
        >
          <label htmlFor="subject-search" className="sr-only">
            Search subjects by name or code
          </label>
          <div className="relative flex-1">
            <span
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            >
              <Icon name="search" className="h-4 w-4" />
            </span>
            <input
              id="subject-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by subject name or code"
              className="w-full rounded-lg border border-border-strong bg-surface py-2.5 pr-3 pl-9 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-strong px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand"
            >
              Search
            </button>
            {(q || search) && (
              <button
                type="button"
                onClick={clearSearch}
                className="rounded-lg border border-border-strong bg-surface px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-surface-muted"
              >
                Clear
              </button>
            )}
          </div>
        </form>
      </PageHeader>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <SubjectResults
          key={`${q}-${page}`}
          branchId={parsedBranch}
          semesterId={parsedSemester}
          q={q}
          page={page}
          onPageChange={setPage}
        />
      </section>
    </>
  )
}
