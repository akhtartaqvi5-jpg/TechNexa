import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { EmptyState, ErrorState, LoadingState } from '../components/AsyncState'
import DocumentCard from '../components/DocumentCard'
import { Icon } from '../components/Icons'
import PageHeader from '../components/PageHeader'
import Pagination from '../components/Pagination'
import SelectField from '../components/SelectField'
import Skeleton from '../components/Skeleton'
import { useApiQuery } from '../hooks/useApiQuery'
import { useAuth } from '../hooks/useAuth'
import { useDemoMode } from '../hooks/useDemoMode'
import { fetchDocuments, fetchSubject } from '../services/catalogueApi'
import type {
  DocumentType,
  Paginated,
  RepositoryDocument,
  Subject,
} from '../types/catalogue'

const PAGE_SIZE = 9

const emptyStateActionClasses =
  'inline-flex items-center gap-2 rounded-lg border border-border-strong bg-surface px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-muted'

function ResourceGridSkeleton() {
  return (
    <div
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
      role="status"
      aria-label="Loading subject resources"
    >
      {Array.from({ length: 6 }).map((_, index) => (
        <div
          key={index}
          className="rounded-2xl border border-border bg-surface p-5 shadow-card"
        >
          <div className="flex gap-2">
            <Skeleton className="h-6 w-20 rounded-full" />
            <Skeleton className="h-6 w-20 rounded-full" />
          </div>
          <Skeleton className="mt-4 h-5 w-4/5" />
          <Skeleton className="mt-2 h-4 w-1/2" />
          <Skeleton className="mt-5 h-3 w-2/3" />
        </div>
      ))}
    </div>
  )
}

function SubjectResources({
  subject,
  documentType,
  examYear,
  page,
  onPageChange,
  onResetFilters,
}: {
  subject: Subject
  documentType: DocumentType | ''
  examYear: string
  page: number
  onPageChange: (page: number) => void
  onResetFilters: () => void
}) {
  const { user } = useAuth()
  const { demoMode } = useDemoMode()
  const hasFilters = Boolean(documentType) || Boolean(examYear)

  const { data, error, loading, reload } = useApiQuery<
    Paginated<RepositoryDocument>
  >(
    (signal) =>
      fetchDocuments(
        {
          subjectId: subject.id,
          documentType: documentType || undefined,
          examYear: examYear ? Number(examYear) : undefined,
          page,
          pageSize: PAGE_SIZE,
        },
        signal,
      ),
    [subject.id, documentType, examYear, page],
  )

  if (loading) {
    return <ResourceGridSkeleton />
  }

  if (error) {
    return <ErrorState message={error} onRetry={reload} />
  }

  if (!data || data.items.length === 0) {
    const semesterPath = `/branches/${subject.branch.id}/semesters/${subject.semester.id}`

    return (
      <EmptyState
        icon="papers"
        title={
          hasFilters
            ? 'No resources match these filters'
            : 'No study resources are available for this subject yet'
        }
        description={
          hasFilters
            ? 'Try a different document type or exam year, or reset the filters to see everything shared for this subject.'
            : demoMode
              ? 'No synthetic sample papers are available for this subject in the demonstration. Explore another subject or open the repository.'
              : 'Approved notes and previous year papers will appear here once they have been reviewed and shared. In the meantime, you can explore other subjects or contribute a resource of your own.'
        }
        action={
          hasFilters ? (
            <button
              type="button"
              onClick={onResetFilters}
              className={emptyStateActionClasses}
            >
              <Icon name="refresh" className="h-4 w-4" />
              Reset filters
            </button>
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link to={semesterPath} className={emptyStateActionClasses}>
                <Icon name="book" className="h-4 w-4" />
                Explore other subjects
              </Link>
              {!demoMode &&
                (user ? (
                  <Link
                    to="/upload"
                    className="inline-flex items-center gap-2 rounded-lg bg-brand-strong px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand"
                  >
                    <Icon name="upload" className="h-4 w-4" />
                    Contribute a resource
                  </Link>
                ) : (
                  <Link
                    to="/register"
                    className="inline-flex items-center gap-2 rounded-lg bg-brand-strong px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand"
                  >
                    <Icon name="user" className="h-4 w-4" />
                    Create an account to contribute
                  </Link>
                ))}
            </div>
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
          {data.total === 1 ? 'resource' : 'resources'}
          {hasFilters
            ? data.total === 1
              ? ' matches these filters'
              : ' match these filters'
            : ' available'}
        </p>
        <p className="text-xs text-ink-muted">
          Approved and shared documents only
        </p>
      </div>

      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data.items.map((document) => (
          <li key={document.id} className="min-w-0">
            <DocumentCard document={document} />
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

function SubjectDetailView({ subjectId }: { subjectId: number }) {
  const [documentType, setDocumentType] = useState<DocumentType | ''>('')
  const [examYearInput, setExamYearInput] = useState('')
  const [examYear, setExamYear] = useState('')
  const [page, setPage] = useState(1)

  const { data: subject, error, loading, reload } = useApiQuery<Subject>(
    (signal) => fetchSubject(subjectId, signal),
    [subjectId],
  )

  const crumbs = subject
    ? [
        { label: 'Home', to: '/' },
        { label: 'Branches', to: '/branches' },
        {
          label: subject.branch.name,
          to: `/branches/${subject.branch.id}`,
        },
        {
          label: `Semester ${subject.semester.number}`,
          to: `/branches/${subject.branch.id}/semesters/${subject.semester.id}`,
        },
        { label: subject.code },
      ]
    : [
        { label: 'Home', to: '/' },
        { label: 'Branches', to: '/branches' },
        { label: 'Subject' },
      ]

  const hasFilters = Boolean(documentType) || Boolean(examYear)

  const handleFilterSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setExamYear(examYearInput.trim())
    setPage(1)
  }

  const resetFilters = () => {
    setDocumentType('')
    setExamYearInput('')
    setExamYear('')
    setPage(1)
  }

  return (
    <>
      <PageHeader
        eyebrow="Subject"
        title={subject ? subject.name : 'Subject details'}
        description={
          subject
            ? `${subject.code} · ${subject.branch.name} · Semester ${subject.semester.number}`
            : 'Loading subject details and approved resources.'
        }
        crumbs={crumbs}
      >
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to={
              subject
                ? `/branches/${subject.branch.id}/semesters/${subject.semester.id}`
                : '/branches'
            }
            className="inline-flex items-center gap-2 rounded-lg border border-border-strong bg-surface px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-muted"
          >
            <Icon name="calendar" className="h-4 w-4" />
            Back to semester
          </Link>
          <Link
            to="/repository"
            className="inline-flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-semibold text-ink-muted transition-colors hover:text-ink"
          >
            <Icon name="papers" className="h-4 w-4" />
            Full repository
          </Link>
        </div>
      </PageHeader>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        {loading && <LoadingState label="Loading subject details…" />}

        {!loading && error && (
          <ErrorState
            message={error}
            onRetry={reload}
            backTo="/branches"
            backLabel="Back to branches"
          />
        )}

        {!loading && !error && subject && (
          <>
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold text-ink">
                  Study resources
                </h2>
                <p className="mt-1 text-sm text-ink-muted">
                  Approved notes and previous year papers shared for this
                  subject.
                </p>
              </div>
              <span className="rounded-full border border-border bg-surface-muted px-3 py-1 text-xs font-medium text-ink-muted">
                {subject.code}
              </span>
            </div>

            <form
              onSubmit={handleFilterSubmit}
              className="mb-8 rounded-2xl border border-border bg-surface p-5"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                <Icon name="filter" className="h-4 w-4 text-brand-strong" />
                Filter resources
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <SelectField
                  id="subject-document-type"
                  label="Document type"
                  value={documentType}
                  onChange={(event) => {
                    setDocumentType(event.target.value as DocumentType | '')
                    setPage(1)
                  }}
                >
                  <option value="">All types</option>
                  <option value="pyq">Previous year papers</option>
                  <option value="notes">Notes</option>
                  <option value="assignment">Assignments</option>
                  <option value="reference">Reference</option>
                  <option value="other">Other</option>
                </SelectField>

                <div className="min-w-0">
                  <label
                    htmlFor="subject-exam-year"
                    className="mb-1.5 block text-sm font-medium text-ink"
                  >
                    Exam year
                  </label>
                  <input
                    id="subject-exam-year"
                    type="number"
                    inputMode="numeric"
                    min={1900}
                    max={2100}
                    placeholder="e.g. 2025"
                    value={examYearInput}
                    onChange={(event) => setExamYearInput(event.target.value)}
                    className="min-h-11 w-full min-w-0 rounded-lg border border-border-strong bg-surface px-3.5 text-sm text-ink placeholder:text-ink-subtle focus:border-brand focus:ring-2 focus:ring-brand/20"
                  />
                </div>

                <div className="flex flex-wrap items-end gap-3 sm:col-span-2 lg:col-span-1">
                  <button
                    type="submit"
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-strong px-4 text-sm font-semibold text-white transition-colors hover:bg-brand"
                  >
                    <Icon name="search" className="h-4 w-4" />
                    Apply filters
                  </button>
                  {hasFilters && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border-strong bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-muted"
                    >
                      <Icon name="refresh" className="h-4 w-4" />
                      Reset
                    </button>
                  )}
                </div>
              </div>
            </form>

            <SubjectResources
              key={`${subject.id}-${documentType}-${examYear}-${page}`}
              subject={subject}
              documentType={documentType}
              examYear={examYear}
              page={page}
              onPageChange={setPage}
              onResetFilters={resetFilters}
            />
          </>
        )}
      </section>
    </>
  )
}

export default function SubjectDetailPage() {
  const { subjectId } = useParams()
  const parsed = Number(subjectId)

  if (!Number.isInteger(parsed) || parsed < 1) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-20 sm:px-6 lg:px-8">
        <ErrorState
          message="That subject link is not valid. Choose a subject from the catalogue to continue."
          backTo="/branches"
          backLabel="Choose a branch"
        />
      </section>
    )
  }

  return <SubjectDetailView key={parsed} subjectId={parsed} />
}
