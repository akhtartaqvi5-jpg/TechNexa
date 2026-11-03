import { Link } from 'react-router-dom'
import { EmptyState, ErrorState, LoadingState } from '../components/AsyncState'
import DocumentProcessingBadge from '../components/DocumentProcessingBadge'
import DocumentStatusBadge from '../components/DocumentStatusBadge'
import { Icon } from '../components/Icons'
import PageHeader from '../components/PageHeader'
import { useApiQuery } from '../hooks/useApiQuery'
import { fetchMyUploads } from '../services/documentsApi'
import { ApiError } from '../services/http'
import { getAccessToken } from '../services/tokenStorage'
import type { DocumentPage, OwnerDocument } from '../types/documents'
import {
  documentTypeLabels,
  formatDate,
  formatFileSize,
} from '../utils/documentFormat'

function ContributionCard({ document }: { document: OwnerDocument }) {
  return (
    <article className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
      <div className="flex flex-wrap items-center gap-2">
        <DocumentStatusBadge status={document.status} />
        <DocumentProcessingBadge status={document.processing_status} />
        <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-300">
          {documentTypeLabels[document.document_type]}
        </span>
        {document.exam_year && (
          <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-300">
            Exam {document.exam_year}
          </span>
        )}
      </div>

      <h2 className="mt-3 text-base font-semibold text-white">
        <Link
          to={`/documents/${document.id}`}
          className="transition-colors hover:text-cyan-300"
        >
          {document.title}
        </Link>
      </h2>

      <p className="mt-1.5 text-sm text-slate-400">
        {document.subject ? (
          <Link
            to={`/subjects/${document.subject.id}`}
            className="transition-colors hover:text-cyan-300"
          >
            {document.subject.name}
          </Link>
        ) : (
          'General resource'
        )}
        {document.unit ? ` · ${document.unit}` : ''}
      </p>

      {document.description && (
        <p className="mt-2 text-sm leading-6 text-slate-400">
          {document.description}
        </p>
      )}

      {(document.status === 'rejected' || document.status === 'removed') &&
        document.moderation_reason && (
          <div
            className={`mt-3 rounded-lg border px-3.5 py-3 text-sm ${
              document.status === 'rejected'
                ? 'border-rose-400/30 bg-rose-400/10 text-rose-100'
                : 'border-slate-400/20 bg-slate-400/10 text-slate-200'
            }`}
            role="status"
          >
            <span className="font-semibold">
              {document.status === 'rejected'
                ? 'Rejection reason: '
                : 'Removal reason: '}
            </span>
            {document.moderation_reason}
          </div>
        )}

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-white/5 pt-3 text-xs text-slate-500">
        {document.branch && <span>{document.branch.code}</span>}
        {document.semester && <span>Semester {document.semester.number}</span>}
        <span>Uploaded {formatDate(document.uploaded_at)}</span>
        <span>{formatFileSize(document.file_size)}</span>
        {document.approved_at && (
          <span>Approved {formatDate(document.approved_at)}</span>
        )}
      </div>

      <Link
        to={`/documents/${document.id}`}
        className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 transition-colors hover:text-cyan-200"
      >
        Open document
        <Icon name="chevronRight" className="h-3.5 w-3.5" />
      </Link>
    </article>
  )
}

export default function MyContributionsPage() {
  const token = getAccessToken()

  const { data, error, loading, reload } = useApiQuery<
    DocumentPage<OwnerDocument>
  >(
    (signal) => {
      if (!token) {
        return Promise.reject(new ApiError(401, 'Authentication required.'))
      }
      return fetchMyUploads(token, signal)
    },
    [token],
  )

  return (
    <>
      <PageHeader
        eyebrow="My contributions"
        title="Shared uploads and their review status"
        description="Track every shared document you have submitted. Pending and rejected files are never public, and rejection or removal reasons are shown here."
        crumbs={[{ label: 'Home', to: '/' }, { label: 'My contributions' }]}
      >
        <Link
          to="/upload"
          className="inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-300"
        >
          <Icon name="arrow" className="h-4 w-4" />
          Upload a resource
        </Link>
      </PageHeader>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        {loading && <LoadingState label="Loading your contributions…" />}

        {!loading && error && <ErrorState message={error} onRetry={reload} />}

        {!loading && !error && data && data.items.length === 0 && (
          <EmptyState
            icon="papers"
            title="No shared contributions yet"
            description="Upload notes, assignments, or previous year papers to submit them for administrator review. Approved resources appear in the public repository."
            action={
              <Link
                to="/upload"
                className="inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-300"
              >
                <Icon name="arrow" className="h-4 w-4" />
                Upload your first resource
              </Link>
            }
          />
        )}

        {!loading && !error && data && data.items.length > 0 && (
          <>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-slate-400">
                <span className="font-medium text-slate-200">{data.total}</span>{' '}
                {data.total === 1 ? 'contribution' : 'contributions'}
              </p>
              <p className="text-xs text-slate-500">
                Only approved shared documents are public
              </p>
            </div>
            <ul className="grid gap-4 lg:grid-cols-2">
              {data.items.map((document) => (
                <li key={document.id}>
                  <ContributionCard document={document} />
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </>
  )
}
