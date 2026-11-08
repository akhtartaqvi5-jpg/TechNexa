import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { EmptyState, ErrorState } from '../components/AsyncState'
import { Icon } from '../components/Icons'
import PageHeader from '../components/PageHeader'
import Pagination from '../components/Pagination'
import SearchField from '../components/SearchField'
import {
  SubjectCard,
  SubjectGridSkeleton,
} from '../components/SubjectCard'
import { useApiQuery } from '../hooks/useApiQuery'
import { fetchBranch, fetchSemesters, fetchSubjects } from '../services/catalogueApi'
import type {
  Branch,
  Paginated,
  Semester,
  Subject,
} from '../types/catalogue'
import {
  pageParam,
  readSubjectState,
  withParamUpdates,
} from '../utils/searchParams'

const PAGE_SIZE = 12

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
            <SubjectCard subject={subject} />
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
  const [searchParams, setSearchParams] = useSearchParams()
  const { q, page } = readSubjectState(searchParams)
  const [search, setSearch] = useState(q)

  useEffect(() => {
    // Keep the draft input in sync when browser back/forward changes the URL.
    // oxlint-disable-next-line react/set-state-in-effect
    setSearch(q)
  }, [q])

  const updateParams = (
    updates: Record<string, string | null | undefined>,
    resetPage = true,
  ) => {
    setSearchParams((current) =>
      withParamUpdates(current, updates, { resetPage }),
    )
  }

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
    updateParams({ q: search.trim().slice(0, 100) || null })
  }

  const clearSearch = () => {
    setSearch('')
    updateParams({ q: null })
  }

  const handlePageChange = (nextPage: number) => {
    updateParams({ page: pageParam(nextPage) }, false)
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
            onPageChange={handlePageChange}
            onClearSearch={clearSearch}
          />
        )}
      </section>
    </>
  )
}
