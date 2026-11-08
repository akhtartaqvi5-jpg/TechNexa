import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import Badge from '../Badge'
import type { BadgeTone } from '../Badge'
import { Icon } from '../Icons'
import Skeleton from '../Skeleton'
import { buttonClasses } from '../buttonStyles'
import { useApiQuery } from '../../hooks/useApiQuery'
import { fetchDocuments, fetchSubjects } from '../../services/catalogueApi'
import type {
  DocumentType,
  Paginated,
  RepositoryDocument,
  Subject,
} from '../../types/catalogue'
import { documentTypeLabels } from '../../utils/documentFormat'
import {
  buildRepositorySearchUrl,
  buildSubjectSearchUrl,
} from '../../utils/searchParams'

const SUBJECT_LIMIT = 4
const DOCUMENT_LIMIT = 6

const typeTone: Record<DocumentType, BadgeTone> = {
  pyq: 'accent',
  notes: 'brand',
  assignment: 'info',
  other: 'neutral',
  reference: 'plum',
}

function ResultSkeleton({ label }: { label: string }) {
  return (
    <div className="mt-3 space-y-2" role="status" aria-label={label}>
      {Array.from({ length: 3 }).map((_, index) => (
        <div
          key={index}
          className="rounded-xl border border-border bg-surface px-3 py-3"
        >
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="mt-2 h-3 w-1/3" />
        </div>
      ))}
    </div>
  )
}

function GroupError({
  message,
  onRetry,
}: {
  message: string
  onRetry: () => void
}) {
  return (
    <div
      className="mt-3 rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger"
      role="alert"
    >
      <p>{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-2 rounded text-xs font-semibold underline decoration-danger/40 underline-offset-2 transition-colors hover:text-ink"
      >
        Try again
      </button>
    </div>
  )
}

function GroupEmpty({ children }: { children: string }) {
  return (
    <p className="mt-3 rounded-xl border border-dashed border-border-strong px-4 py-5 text-sm leading-6 text-ink-muted">
      {children}
    </p>
  )
}

function GroupHeading({ label, count }: { label: string; count: number }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h3 className="text-xs font-semibold tracking-[0.16em] text-ink-subtle uppercase">
        {label}
      </h3>
      <span className="text-xs text-ink-muted">
        {count} {count === 1 ? 'match' : 'matches'}
      </span>
    </div>
  )
}

const rowClasses =
  'group flex items-center gap-3 rounded-xl border border-transparent px-3 py-3 transition-colors hover:border-border hover:bg-surface-muted focus-visible:bg-surface-muted'

export default function HomeSearchResults({ query }: { query: string }) {
  const headingRef = useRef<HTMLHeadingElement>(null)

  const subjects = useApiQuery<Paginated<Subject>>(
    (signal) => fetchSubjects({ q: query, pageSize: SUBJECT_LIMIT }, signal),
    [query],
  )

  const documents = useApiQuery<Paginated<RepositoryDocument>>(
    (signal) => fetchDocuments({ q: query, pageSize: DOCUMENT_LIMIT }, signal),
    [query],
  )

  useEffect(() => {
    headingRef.current?.focus()
  }, [])

  const loading = subjects.loading || documents.loading
  const total = (subjects.data?.total ?? 0) + (documents.data?.total ?? 0)
  const hasError = Boolean(subjects.error || documents.error)
  const noResults = !loading && !hasError && total === 0

  return (
    <section
      aria-labelledby="home-search-results"
      className="scroll-mt-24 border-b border-border bg-canvas"
    >
      <div className="mx-auto max-w-6xl px-4 pt-8 pb-12 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-border bg-surface p-5 shadow-card sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold tracking-[0.16em] text-brand-strong uppercase">
                Search results
              </p>
              <h2
                ref={headingRef}
                id="home-search-results"
                tabIndex={-1}
                className="mt-1 font-serif text-2xl font-semibold tracking-tight text-ink focus:outline-none sm:text-3xl"
              >
                Results for &ldquo;{query}&rdquo;
              </h2>
            </div>
          </div>

          <p className="sr-only" role="status" aria-live="polite">
            {loading
              ? `Searching for ${query}.`
              : hasError
                ? 'Some search results could not be loaded.'
                : `${total} ${total === 1 ? 'result' : 'results'} for ${query}.`}
          </p>

          {noResults ? (
            <div className="mt-6 rounded-2xl border border-dashed border-border-strong bg-surface-muted/50 px-5 py-9 text-center">
              <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-brand/20 bg-brand-soft text-brand-strong">
                <Icon name="search" className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-base font-semibold text-ink">
                No matches for &ldquo;{query}&rdquo;
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-ink-muted">
                Search matches subject names and codes, and document titles. Try
                a subject code such as CS301, or a shorter phrase.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <Link
                  to="/branches"
                  className={buttonClasses({ variant: 'secondary', size: 'sm' })}
                >
                  Browse the catalogue
                </Link>
                <Link
                  to="/repository"
                  className={buttonClasses({ variant: 'ghost', size: 'sm' })}
                >
                  Browse all resources
                </Link>
              </div>
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-7 lg:grid-cols-[0.9fr_1.1fr] lg:gap-9">
              <div>
                <GroupHeading
                  label="Subjects"
                  count={subjects.data?.total ?? 0}
                />

                {subjects.loading ? (
                  <ResultSkeleton label="Loading matching subjects" />
                ) : subjects.error ? (
                  <GroupError
                    message={subjects.error}
                    onRetry={subjects.reload}
                  />
                ) : subjects.data && subjects.data.items.length > 0 ? (
                  <ul className="mt-2">
                    {subjects.data.items.map((subject) => (
                      <li key={subject.id}>
                        <Link
                          to={`/subjects/${subject.id}`}
                          className={rowClasses}
                        >
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-brand/20 bg-brand-soft text-brand-strong">
                            <Icon name="bookOpen" className="h-4 w-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold text-ink transition-colors group-hover:text-brand-strong">
                              {subject.name}
                            </span>
                            <span className="mt-0.5 block text-xs text-ink-muted">
                              {subject.code} &middot; {subject.branch.code}{' '}
                              &middot; Semester {subject.semester.number}
                            </span>
                          </span>
                          <Icon
                            name="chevronRight"
                            className="h-4 w-4 shrink-0 text-ink-subtle transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transform-none"
                          />
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <GroupEmpty>
                    No subjects match this search. Try a subject name or code,
                    or browse the catalogue.
                  </GroupEmpty>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                  {(subjects.data?.total ?? 0) > 0 && (
                    <Link
                      to={buildSubjectSearchUrl(query)}
                      className="inline-flex items-center gap-1.5 rounded text-xs font-semibold text-brand-strong transition-colors hover:text-brand"
                    >
                      See all {subjects.data?.total} matching{' '}
                      {subjects.data?.total === 1 ? 'subject' : 'subjects'}
                      <Icon name="arrow" className="h-3.5 w-3.5" />
                    </Link>
                  )}
                  <Link
                    to="/branches"
                    className="inline-flex items-center gap-1.5 rounded text-xs font-semibold text-ink-muted transition-colors hover:text-brand"
                  >
                    Browse the catalogue
                    <Icon name="arrow" className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>

              <div>
                <GroupHeading
                  label="Study resources"
                  count={documents.data?.total ?? 0}
                />

                {documents.loading ? (
                  <ResultSkeleton label="Loading matching study resources" />
                ) : documents.error ? (
                  <GroupError
                    message={documents.error}
                    onRetry={documents.reload}
                  />
                ) : documents.data && documents.data.items.length > 0 ? (
                  <ul className="mt-2">
                    {documents.data.items.map((document) => {
                      const meta = [
                        document.subject?.name,
                        document.branch?.code,
                        document.semester
                          ? `Semester ${document.semester.number}`
                          : null,
                        document.exam_year
                          ? `Exam ${document.exam_year}`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' \u00b7 ')

                      return (
                        <li key={document.id}>
                          <Link
                            to={`/documents/${document.id}`}
                            className={rowClasses}
                          >
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-accent/30 bg-accent-soft text-accent-ink">
                              <Icon
                                name={
                                  document.document_type === 'notes'
                                    ? 'notes'
                                    : 'papers'
                                }
                                className="h-4 w-4"
                              />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="flex flex-wrap items-center gap-2">
                                <Badge
                                  tone={
                                    typeTone[document.document_type] ??
                                    'neutral'
                                  }
                                >
                                  {documentTypeLabels[document.document_type] ??
                                    'Resource'}
                                </Badge>
                              </span>
                              <span className="mt-1 block truncate text-sm font-semibold text-ink transition-colors group-hover:text-brand-strong">
                                {document.title}
                              </span>
                              {meta && (
                                <span className="mt-0.5 block truncate text-xs text-ink-muted">
                                  {meta}
                                </span>
                              )}
                            </span>
                            <Icon
                              name="chevronRight"
                              className="h-4 w-4 shrink-0 text-ink-subtle transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transform-none"
                            />
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                ) : (
                  <GroupEmpty>
                    No resources match this search. Try a document title, or
                    browse the repository.
                  </GroupEmpty>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                  {(documents.data?.total ?? 0) > 0 && (
                    <Link
                      to={buildRepositorySearchUrl(query)}
                      className="inline-flex items-center gap-1.5 rounded text-xs font-semibold text-brand-strong transition-colors hover:text-brand"
                    >
                      See all {documents.data?.total} matching{' '}
                      {documents.data?.total === 1 ? 'resource' : 'resources'}
                      <Icon name="arrow" className="h-3.5 w-3.5" />
                    </Link>
                  )}
                  <Link
                    to="/repository"
                    className="inline-flex items-center gap-1.5 rounded text-xs font-semibold text-ink-muted transition-colors hover:text-brand"
                  >
                    Browse the repository
                    <Icon name="arrow" className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
