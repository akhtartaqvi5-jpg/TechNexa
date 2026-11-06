import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { EmptyState, ErrorState } from '../components/AsyncState'
import { Icon } from '../components/Icons'
import PageHeader from '../components/PageHeader'
import Pagination from '../components/Pagination'
import SearchField from '../components/SearchField'
import Skeleton from '../components/Skeleton'
import { useApiQuery } from '../hooks/useApiQuery'
import { fetchBranch, fetchSemesters, fetchSubjects } from '../services/catalogueApi'
import type {
  Branch,
  Paginated,
  Semester,
  Subject,
} from '../types/catalogue'

const PAGE_SIZE = 12

const cardClasses =
  'group flex h-full flex-col rounded-2xl border border-border bg-surface p-5 shadow-card transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-raised motion-reduce:transform-none motion-reduce:transition-none'

type SubjectContext = {
  branch: Branch
  semester: Semester | null
}

type SubjectResultsProps = {
  branchId: number
  semesterId: number
  q: string
  page: number
  onPageChange: (page: number) => void
  onClearSearch: () => void
}

function SubjectGridSkeleton() {
  return (
    <div
      className="grid grid-cols-1 gap-4 sm:grid-cols-2"
      role="status"
      aria-label="Loading subjects"
    >
      {Array.from({ length: 4 }).map((_, index) => (
        <div
          key={index}
          className="rounded-2xl border border-border bg-surface p-5 shadow-card"
        >
          <div className="flex items-start justify-between gap-3">
            <Skeleton className="h-10 w-10 rounded-xl" />
            <Skeleton className="h-6 w-16 rounded-full" />
          </div>
          <Skeleton className="mt-4 h-5 w-3/4" />
          <Skeleton className="mt-2 h-4 w-1/2" />
          <Skeleton className="mt-5 h-4 w-24" />
        </div>
      ))}
    </div>
  )
}

function SubjectResults({
  branchId,
  semesterId,
  q,
  page,
  onPageChange,
  onClearSearch,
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
    return <SubjectGridSkeleton />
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
            ? `No subject matches “${q}”. Try a different name or subject code.`
            : 'No subjects have been added for this branch and semester yet. You can still browse approved resources in the repository.'
        }
        action={
          q ? (
            <button
              type="button"
              onClick={onClearSearch}
              className="inline-flex items-center gap-2 rounded-lg border border-border-strong bg-surface px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-muted"
            >
              <Icon name="refresh" className="h-4 w-4" />
              Clear search
            </button>
          ) : (
            <Link
              to="/repository"
              className="inline-flex items-center gap-2 rounded-lg border border-border-strong bg-surface px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-muted"
            >
              <Icon name="papers" className="h-4 w-4" />
              Browse resources
            </Link>
          )
        }
      />
    )
  }

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-ink-muted">
          <span className="font-medium text-ink">{data.total}</span>{' '}
          {data.total === 1 ? 'subject' : 'subjects'}
          {q ? (
            <>
              {' '}
              matching <span className="font-medium text-ink">“{q}”</span>
            </>
          ) : (
            ' found'
          )}
        </p>
        <p className="text-xs text-ink-muted">
          Select a subject to see its resources
        </p>
      </div>

      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {data.items.map((subject) => (
          <li key={subject.id} className="min-w-0">
            <Link to={`/subjects/${subject.id}`} className={cardClasses}>
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-brand/15 bg-brand-soft text-brand-strong">
                  <Icon name="book" className="h-4.5 w-4.5" />
                </span>
                <span className="rounded-full border border-border bg-surface-muted px-2.5 py-1 text-[11px] font-medium text-ink-muted">
                  {subject.code}
                </span>
              </div>

              <h2 className="mt-4 text-base leading-snug font-semibold text-ink">
                {subject.name}
              </h2>
              <p className="mt-1.5 text-sm text-ink-muted">
                {subject.branch.name} · Semester {subject.semester.number}
              </p>

              <span className="mt-auto flex items-center gap-1.5 pt-5 text-sm font-medium text-brand-strong">
                View subject
                <Icon
                  name="arrow"
                  className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:transform-none"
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

  const validIds =
    Number.isInteger(parsedBranch) &&
    parsedBranch > 0 &&
    Number.isInteger(parsedSemester) &&
    parsedSemester > 0

  if (!validIds) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-20 sm:px-6 lg:px-8">
        <ErrorState
          message="That semester link is not valid. Choose a branch and semester from the catalogue to continue."
          backTo="/branches"
          backLabel="Choose a branch"
        />
      </section>
    )
  }

  return (
    <SubjectsBrowser
      key={`${parsedBranch}-${parsedSemester}`}
      branchId={parsedBranch}
      semesterId={parsedSemester}
    />
  )
}

function SubjectsBrowser({
  branchId,
  semesterId,
}: {
  branchId: number
  semesterId: number
}) {
  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)

  const context = useApiQuery<SubjectContext>(
    (signal) =>
      Promise.all([
        fetchBranch(branchId, signal),
        fetchSemesters(signal),
      ]).then(([branch, semesters]) => ({
        branch,
        semester:
          semesters.find((semester) => semester.id === semesterId) ?? null,
      })),
    [branchId, semesterId],
  )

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

  const branch = context.data?.branch
  const semester = context.data?.semester ?? null
  const missingSemester = Boolean(context.data) && !semester

  const crumbs = branch
    ? [
        { label: 'Home', to: '/' },
        { label: 'Branches', to: '/branches' },
        { label: branch.name, to: `/branches/${branch.id}` },
        { label: semester ? `Semester ${semester.number}` : 'Semester' },
      ]
    : [
        { label: 'Home', to: '/' },
        { label: 'Branches', to: '/branches' },
        { label: 'Subjects' },
      ]

  return (
    <>
      <PageHeader
        eyebrow="Academic catalogue"
        title={
          branch && semester
            ? `Semester ${semester.number} subjects`
            : 'Browse subjects'
        }
        description={
          branch && semester
            ? `Subjects offered in ${branch.name} (${branch.code}) for semester ${semester.number}. Open a subject to see its approved notes and previous year papers.`
            : 'Search the subject catalogue or pick from the list. Open a subject to see its approved notes and previous year papers.'
        }
        crumbs={crumbs}
      >
        <SearchField
          id="subject-search"
          label="Search subjects by name or code"
          value={search}
          onValueChange={setSearch}
          placeholder="Search by subject name or code"
          onSubmit={handleSearch}
          onClear={clearSearch}
          className="w-full max-w-xl"
        />
      </PageHeader>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        {context.loading && <SubjectGridSkeleton />}

        {!context.loading && context.error && (
          <ErrorState
            message={context.error}
            onRetry={context.reload}
            backTo="/branches"
            backLabel="Choose a branch"
          />
        )}

        {!context.loading && !context.error && missingSemester && (
          <ErrorState
            message="That semester is not available for this branch. Choose a semester from the branch page to continue."
            backTo={`/branches/${branchId}`}
            backLabel="Choose a semester"
          />
        )}

        {!context.loading && !context.error && branch && semester && (
          <SubjectResults
            key={`${branchId}-${semesterId}-${q}-${page}`}
            branchId={branchId}
            semesterId={semesterId}
            q={q}
            page={page}
            onPageChange={setPage}
            onClearSearch={clearSearch}
          />
        )}
      </section>
    </>
  )
}
