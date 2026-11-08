import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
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
import { fetchSubjects } from '../services/catalogueApi'
import type { Paginated, Subject } from '../types/catalogue'
import {
  pageParam,
  readSubjectState,
  withParamUpdates,
} from '../utils/searchParams'

const PAGE_SIZE = 12

export default function SubjectSearchPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { q, page } = readSubjectState(searchParams)
  const [search, setSearch] = useState(q)

  useEffect(() => {
    // Keep the draft input in sync when browser back/forward changes the URL.
    // oxlint-disable-next-line react/set-state-in-effect
    setSearch(q)
  }, [q])

  const { data, error, loading, reload } = useApiQuery<Paginated<Subject>>(
    (signal) =>
      fetchSubjects(
        {
          q: q || undefined,
          page,
          pageSize: PAGE_SIZE,
        },
        signal,
      ),
    [q, page],
  )

  const updateParams = (
    updates: Record<string, string | null | undefined>,
    resetPage = true,
  ) => {
    setSearchParams((current) =>
      withParamUpdates(current, updates, { resetPage }),
    )
  }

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

  return (
    <>
      <PageHeader
        eyebrow="Academic catalogue"
        title={
          q ? `Subjects matching “${q}”` : 'Browse all subjects'
        }
        description="Search the subject catalogue by name or code, then open a subject to see its approved notes and previous year papers."
        crumbs={[{ label: 'Home', to: '/' }, { label: 'Subjects' }]}
      >
        <SearchField
          id="subject-search-all"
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
        {loading && <SubjectGridSkeleton />}

        {!loading && error && (
          <ErrorState
            message={error}
            onRetry={reload}
            backTo="/branches"
            backLabel="Browse branches"
          />
        )}

        {!loading && !error && data && data.items.length === 0 && (
          <EmptyState
            icon="book"
            title={q ? 'No matching subjects' : 'No subjects yet'}
            description={
              q
                ? `No subject matches “${q}”. Try a different name or subject code.`
                : 'No subjects have been added to the catalogue yet. You can still browse approved resources in the repository.'
            }
            action={
              q ? (
                <button
                  type="button"
                  onClick={clearSearch}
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
        )}

        {!loading && !error && data && data.items.length > 0 && (
          <>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-ink-muted">
                <span className="font-medium text-ink">{data.total}</span>{' '}
                {data.total === 1 ? 'subject' : 'subjects'}
                {q ? (
                  <>
                    {' '}
                    matching{' '}
                    <span className="font-medium text-ink">“{q}”</span>
                  </>
                ) : (
                  ' in the catalogue'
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
              onPageChange={handlePageChange}
            />
          </>
        )}
      </section>
    </>
  )
}
