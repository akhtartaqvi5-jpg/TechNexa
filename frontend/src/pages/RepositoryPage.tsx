import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { EmptyState, ErrorState, LoadingState } from '../components/AsyncState'
import DocumentCard from '../components/DocumentCard'
import { Icon } from '../components/Icons'
import PageHeader from '../components/PageHeader'
import Pagination from '../components/Pagination'
import { useApiQuery } from '../hooks/useApiQuery'
import {
  fetchBranches,
  fetchDocuments,
  fetchSemesters,
  fetchSubjects,
} from '../services/catalogueApi'
import type {
  Branch,
  DocumentType,
  Paginated,
  RepositoryDocument,
  Semester,
  Subject,
} from '../types/catalogue'

const PAGE_SIZE = 12
const DOCUMENT_TYPES: DocumentType[] = [
  'pyq',
  'notes',
  'assignment',
  'other',
  'reference',
]

function isDocumentType(value: string | null): value is DocumentType {
  return value !== null && (DOCUMENT_TYPES as string[]).includes(value)
}

type RepositoryFilters = {
  branchId: number
  semesterId: number
  subjectId: number
  documentType: DocumentType | ''
  examYear: number
  q: string
}

type FilterOptions = {
  branches: Branch[]
  semesters: Semester[]
}

function RepositoryResults({
  filters,
  page,
  onPageChange,
  onReset,
}: {
  filters: RepositoryFilters
  page: number
  onPageChange: (page: number) => void
  onReset: () => void
}) {
  const { data, error, loading, reload } = useApiQuery<
    Paginated<RepositoryDocument>
  >(
    (signal) =>
      fetchDocuments(
        {
          branchId: filters.branchId || undefined,
          semesterId: filters.semesterId || undefined,
          subjectId: filters.subjectId || undefined,
          documentType: filters.documentType || undefined,
          examYear: filters.examYear || undefined,
          q: filters.q || undefined,
          page,
          pageSize: PAGE_SIZE,
        },
        signal,
      ),
    [
      filters.branchId,
      filters.semesterId,
      filters.subjectId,
      filters.documentType,
      filters.examYear,
      filters.q,
      page,
    ],
  )

  if (loading) {
    return <LoadingState label="Loading repository…" />
  }

  if (error) {
    return <ErrorState message={error} onRetry={reload} />
  }

  if (!data || data.items.length === 0) {
    return (
      <EmptyState
        icon="papers"
        title="No resources match these filters"
        description="Only approved, shared notes and previous year papers appear here. Try a different branch, semester, subject, type, or search term."
        action={
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-2 rounded-lg border border-border-strong bg-surface px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-muted"
          >
            <Icon name="refresh" className="h-4 w-4" />
            Reset filters
          </button>
        }
      />
    )
  }

  return (
    <>
      <h2 className="sr-only">Repository results</h2>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-ink-muted">
          <span className="font-medium text-ink">{data.total}</span>{' '}
          {data.total === 1 ? 'resource' : 'resources'} found
        </p>
        <p className="text-xs text-ink-muted">
          Approved and shared documents only
        </p>
      </div>

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data.items.map((document) => (
          <li key={document.id}>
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

export default function RepositoryPage() {
  const [searchParams] = useSearchParams()
  const initialQuery = searchParams.get('q') ?? ''
  const initialType = searchParams.get('document_type')

  const [branchId, setBranchId] = useState(
    searchParams.get('branch_id') ?? '',
  )
  const [semesterId, setSemesterId] = useState(
    searchParams.get('semester_id') ?? '',
  )
  const [subjectId, setSubjectId] = useState(
    searchParams.get('subject_id') ?? '',
  )
  const [documentType, setDocumentType] = useState<DocumentType | ''>(
    isDocumentType(initialType) ? initialType : '',
  )
  const [examYearInput, setExamYearInput] = useState(
    searchParams.get('exam_year') ?? '',
  )
  const [examYear, setExamYear] = useState(searchParams.get('exam_year') ?? '')
  const [searchInput, setSearchInput] = useState(initialQuery)
  const [q, setQ] = useState(initialQuery)
  const [page, setPage] = useState(1)

  const options = useApiQuery<FilterOptions>(
    (signal) =>
      Promise.all([fetchBranches(signal), fetchSemesters(signal)]).then(
        ([branches, semesters]) => ({ branches, semesters }),
      ),
    [],
  )

  const subjectOptions = useApiQuery<Paginated<Subject>>(
    (signal) =>
      fetchSubjects(
        {
          branchId: branchId ? Number(branchId) : undefined,
          semesterId: semesterId ? Number(semesterId) : undefined,
          pageSize: 100,
        },
        signal,
      ),
    [branchId, semesterId],
  )

  const filters: RepositoryFilters = {
    branchId: branchId ? Number(branchId) : 0,
    semesterId: semesterId ? Number(semesterId) : 0,
    subjectId: subjectId ? Number(subjectId) : 0,
    documentType,
    examYear: examYear ? Number(examYear) : 0,
    q,
  }

  const resetFilters = () => {
    setBranchId('')
    setSemesterId('')
    setSubjectId('')
    setDocumentType('')
    setExamYearInput('')
    setExamYear('')
    setSearchInput('')
    setQ('')
    setPage(1)
  }

  const handleBranchChange = (value: string) => {
    setBranchId(value)
    setSubjectId('')
    setPage(1)
  }

  const handleSemesterChange = (value: string) => {
    setSemesterId(value)
    setSubjectId('')
    setPage(1)
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setQ(searchInput.trim())
    setExamYear(examYearInput.trim())
    setPage(1)
  }

  const hasFilters =
    Boolean(branchId) ||
    Boolean(semesterId) ||
    Boolean(subjectId) ||
    Boolean(documentType) ||
    Boolean(examYear) ||
    Boolean(q)

  return (
    <>
      <PageHeader
        eyebrow="Repository"
        title="Browse approved study resources"
        description="Previous year papers and notes shared across branches and semesters. Only approved, shared documents are listed — pending, rejected, removed, and private uploads never appear."
        crumbs={[{ label: 'Home', to: '/' }, { label: 'Repository' }]}
      >
        <Link
          to="/branches"
          className="inline-flex items-center gap-2 rounded-lg border border-border-strong bg-surface px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-muted"
        >
          <Icon name="branch" className="h-4 w-4" />
          Browse by branch
        </Link>
      </PageHeader>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-border bg-surface p-5"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Icon name="filter" className="h-4 w-4 text-brand-strong" />
            Filters
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="flex min-w-0 flex-col gap-1.5 text-xs font-medium text-ink-muted">
              Branch
              <select
                value={branchId}
                onChange={(event) => handleBranchChange(event.target.value)}
                className="w-full min-w-0 rounded-lg border border-border-strong bg-surface px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
              >
                <option value="">All branches</option>
                {options.data?.branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.code} — {branch.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex min-w-0 flex-col gap-1.5 text-xs font-medium text-ink-muted">
              Semester
              <select
                value={semesterId}
                onChange={(event) => handleSemesterChange(event.target.value)}
                className="w-full min-w-0 rounded-lg border border-border-strong bg-surface px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
              >
                <option value="">All semesters</option>
                {options.data?.semesters.map((semester) => (
                  <option key={semester.id} value={semester.id}>
                    Semester {semester.number}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex min-w-0 flex-col gap-1.5 text-xs font-medium text-ink-muted">
              Subject
              <select
                value={subjectId}
                onChange={(event) => {
                  setSubjectId(event.target.value)
                  setPage(1)
                }}
                disabled={subjectOptions.loading}
                className="w-full min-w-0 rounded-lg border border-border-strong bg-surface px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none disabled:opacity-60"
              >
                <option value="">
                  {subjectOptions.loading ? 'Loading subjects…' : 'All subjects'}
                </option>
                {subjectOptions.data?.items.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.code} — {subject.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex min-w-0 flex-col gap-1.5 text-xs font-medium text-ink-muted">
              Document type
              <select
                value={documentType}
                onChange={(event) => {
                  setDocumentType(event.target.value as DocumentType | '')
                  setPage(1)
                }}
                className="w-full min-w-0 rounded-lg border border-border-strong bg-surface px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
              >
                <option value="">All types</option>
                <option value="pyq">Previous year papers</option>
                <option value="notes">Notes</option>
                <option value="assignment">Assignments</option>
                <option value="other">Other</option>
                <option value="reference">Reference</option>
              </select>
            </label>

            <label className="flex min-w-0 flex-col gap-1.5 text-xs font-medium text-ink-muted">
              Exam year
              <input
                type="number"
                inputMode="numeric"
                min={1900}
                max={2100}
                placeholder="e.g. 2025"
                value={examYearInput}
                onChange={(event) => setExamYearInput(event.target.value)}
                className="w-full min-w-0 rounded-lg border border-border-strong bg-surface px-3 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
              />
            </label>

            <label className="flex min-w-0 flex-col gap-1.5 text-xs font-medium text-ink-muted">
              Search titles
              <input
                type="search"
                placeholder="Search document titles"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                className="w-full min-w-0 rounded-lg border border-border-strong bg-surface px-3 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
              />
            </label>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-brand-strong px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand"
            >
              <Icon name="search" className="h-4 w-4" />
              Apply filters
            </button>
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-2 rounded-lg border border-border-strong bg-surface px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-surface-muted"
              >
                <Icon name="refresh" className="h-4 w-4" />
                Reset
              </button>
            )}
          </div>
        </form>

        <div className="mt-8">
          <RepositoryResults
            key={`${branchId}|${semesterId}|${subjectId}|${documentType}|${examYear}|${q}|${page}`}
            filters={filters}
            page={page}
            onPageChange={setPage}
            onReset={resetFilters}
          />
        </div>
      </section>
    </>
  )
}
