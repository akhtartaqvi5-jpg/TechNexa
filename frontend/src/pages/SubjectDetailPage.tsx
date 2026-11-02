import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { EmptyState, ErrorState, LoadingState } from '../components/AsyncState'
import DocumentCard from '../components/DocumentCard'
import { Icon } from '../components/Icons'
import PageHeader from '../components/PageHeader'
import Pagination from '../components/Pagination'
import { useApiQuery } from '../hooks/useApiQuery'
import { fetchDocuments, fetchSubject } from '../services/catalogueApi'
import type {
  Paginated,
  RepositoryDocument,
  Subject,
} from '../types/catalogue'

const PAGE_SIZE = 9

type SubjectDetail = {
  subject: Subject
  documents: Paginated<RepositoryDocument>
}

function SubjectDetailView({
  subjectId,
  page,
  onPageChange,
}: {
  subjectId: number
  page: number
  onPageChange: (page: number) => void
}) {
  const { data, error, loading, reload } = useApiQuery<SubjectDetail>(
    (signal) =>
      Promise.all([
        fetchSubject(subjectId, signal),
        fetchDocuments(
          { subjectId, page, pageSize: PAGE_SIZE },
          signal,
        ),
      ]).then(([subject, documents]) => ({ subject, documents })),
    [subjectId, page],
  )

  const crumbs = data
    ? [
        { label: 'Home', to: '/' },
        { label: 'Branches', to: '/branches' },
        { label: data.subject.branch.code, to: `/branches/${data.subject.branch.id}` },
        {
          label: `Semester ${data.subject.semester.number}`,
          to: `/branches/${data.subject.branch.id}/semesters/${data.subject.semester.id}`,
        },
        { label: data.subject.code },
      ]
    : [
        { label: 'Home', to: '/' },
        { label: 'Branches', to: '/branches' },
        { label: 'Subject' },
      ]

  return (
    <>
      <PageHeader
        eyebrow="Subject"
        title={data ? data.subject.name : 'Subject details'}
        description={
          data
            ? `${data.subject.branch.name} · Semester ${data.subject.semester.number} · ${data.subject.code}`
            : 'Loading subject details and approved resources.'
        }
        crumbs={crumbs}
      >
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to={
              data
                ? `/branches/${data.subject.branch.id}/semesters/${data.subject.semester.id}`
                : '/branches'
            }
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-200 transition-colors hover:border-white/30 hover:text-white"
          >
            <Icon name="calendar" className="h-4 w-4" />
            Back to semester
          </Link>
          <Link
            to="/repository"
            className="inline-flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-semibold text-slate-300 transition-colors hover:text-white"
          >
            <Icon name="papers" className="h-4 w-4" />
            Full repository
          </Link>
        </div>
      </PageHeader>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        {loading && <LoadingState label="Loading subject resources…" />}

        {!loading && error && (
          <ErrorState message={error} onRetry={reload} />
        )}

        {!loading && !error && data && (
          <>
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold text-white">
                  Available resources
                </h2>
                <p className="mt-1 text-sm text-slate-400">
                  Approved notes and previous year papers shared for this
                  subject.
                </p>
              </div>
              <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-slate-300">
                {data.documents.total}{' '}
                {data.documents.total === 1 ? 'resource' : 'resources'}
              </span>
            </div>

            {data.documents.items.length === 0 ? (
              <EmptyState
                icon="papers"
                title="No resources available yet"
                description="There are no approved notes or previous year papers for this subject yet. Check back after resources have been reviewed and shared."
              />
            ) : (
              <>
                <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {data.documents.items.map((document) => (
                    <li key={document.id}>
                      <DocumentCard document={document} />
                    </li>
                  ))}
                </ul>

                <Pagination
                  page={data.documents.page}
                  total={data.documents.total}
                  pageSize={data.documents.page_size}
                  onPageChange={onPageChange}
                />
              </>
            )}
          </>
        )}
      </section>
    </>
  )
}

export default function SubjectDetailPage() {
  const { subjectId } = useParams()
  const parsed = Number(subjectId)
  const [page, setPage] = useState(1)

  if (!Number.isInteger(parsed) || parsed < 1) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-20 sm:px-6 lg:px-8">
        <ErrorState
          message="That subject link is not valid."
          backTo="/branches"
          backLabel="Choose a branch"
        />
      </section>
    )
  }

  return (
    <SubjectDetailView
      key={`${parsed}-${page}`}
      subjectId={parsed}
      page={page}
      onPageChange={setPage}
    />
  )
}
