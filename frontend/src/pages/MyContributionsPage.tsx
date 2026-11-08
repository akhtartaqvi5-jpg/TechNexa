import { useState } from 'react'
import { Link } from 'react-router-dom'
import { EmptyState, ErrorState, LoadingState } from '../components/AsyncState'
import Badge from '../components/Badge'
import Card from '../components/Card'
import DocumentStatusBadge from '../components/DocumentStatusBadge'
import { Icon } from '../components/Icons'
import PageHeader from '../components/PageHeader'
import Pagination from '../components/Pagination'
import { buttonClasses } from '../components/buttonStyles'
import { useApiQuery } from '../hooks/useApiQuery'
import { fetchMyUploads } from '../services/documentsApi'
import { ApiError } from '../services/http'
import { getAccessToken } from '../services/tokenStorage'
import type {
  DocumentPage,
  DocumentStatus,
  OwnerDocument,
} from '../types/documents'
import {
  documentTypeLabels,
  formatDate,
  formatFileSize,
} from '../utils/documentFormat'

const PAGE_SIZE = 20

const statusGuidance: Record<
  DocumentStatus,
  { title: string; description: string; tone: 'warning' | 'success' | 'danger' | 'neutral' }
> = {
  pending: {
    title: 'Waiting for review',
    description:
      'An administrator will check this upload. You will see the decision on this page.',
    tone: 'warning',
  },
  approved: {
    title: 'Approved and public',
    description:
      'This resource is now available in the shared repository for other students.',
    tone: 'success',
  },
  rejected: {
    title: 'Not approved',
    description:
      'This upload was not accepted. Read the reason below, then upload a corrected file if you want to try again.',
    tone: 'danger',
  },
  removed: {
    title: 'Removed from the repository',
    description:
      'This resource is no longer public. The reason below explains what happened.',
    tone: 'neutral',
  },
}

function guidanceClasses(tone: 'warning' | 'success' | 'danger' | 'neutral') {
  if (tone === 'success') {
    return 'border-success/30 bg-success-soft text-success'
  }
  if (tone === 'danger') {
    return 'border-danger/30 bg-danger-soft text-danger'
  }
  if (tone === 'warning') {
    return 'border-warning/30 bg-warning-soft text-warning-ink'
  }
  return 'border-border-strong bg-surface-muted text-ink-muted'
}

function ContributionCard({ document }: { document: OwnerDocument }) {
  const guidance = statusGuidance[document.status]
  const showReason =
    (document.status === 'rejected' || document.status === 'removed') &&
    Boolean(document.moderation_reason)

  return (
    <Card className="flex h-full min-w-0 flex-col p-5 transition-colors hover:border-border-strong">
      <div className="flex flex-wrap items-center gap-2">
        <DocumentStatusBadge status={document.status} />
        <Badge tone="neutral">{documentTypeLabels[document.document_type]}</Badge>
        {document.exam_year && (
          <Badge tone="neutral">Exam {document.exam_year}</Badge>
        )}
      </div>

      <h2 className="mt-3 text-base leading-snug font-semibold break-words text-ink">
        <Link
          to={`/documents/${document.id}`}
          className="transition-colors hover:text-brand-strong"
        >
          {document.title}
        </Link>
      </h2>

      <p className="mt-1.5 text-sm break-words text-ink-muted">
        {document.subject ? (
          <Link
            to={`/subjects/${document.subject.id}`}
            className="transition-colors hover:text-brand-strong"
          >
            {document.subject.name}
          </Link>
        ) : (
          'General resource'
        )}
        {document.unit ? ` · ${document.unit}` : ''}
      </p>

      {document.description && (
        <p className="mt-2 line-clamp-3 text-sm leading-6 text-ink-muted">
          {document.description}
        </p>
      )}

      <div
        className={`mt-3 rounded-lg border px-3.5 py-3 text-sm ${guidanceClasses(guidance.tone)}`}
      >
        <p className="flex items-center gap-2 font-semibold">
          <Icon
            name={
              guidance.tone === 'success'
                ? 'check'
                : guidance.tone === 'warning'
                  ? 'clock'
                  : guidance.tone === 'danger'
                    ? 'alert'
                    : 'book'
            }
            className="h-4 w-4 shrink-0"
          />
          {guidance.title}
        </p>
        <p className="mt-1 text-xs leading-5 text-ink-muted">
          {guidance.description}
        </p>
      </div>

      {showReason && (
        <div
          className={`mt-3 rounded-lg border px-3.5 py-3 text-sm ${
            document.status === 'rejected'
              ? 'border-danger/30 bg-danger-soft text-ink'
              : 'border-border-strong bg-surface-muted text-ink'
          }`}
          role="status"
        >
          <p className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
            {document.status === 'rejected'
              ? 'Rejection reason'
              : 'Removal reason'}
          </p>
          <p className="mt-1 leading-6 break-words">
            {document.moderation_reason}
          </p>
        </div>
      )}

      <dl className="mt-auto grid gap-x-4 gap-y-2 border-t border-border pt-4 text-xs sm:grid-cols-2">
        {document.branch && (
          <div>
            <dt className="text-ink-muted">Branch</dt>
            <dd className="mt-0.5 font-medium text-ink">{document.branch.code}</dd>
          </div>
        )}
        {document.semester && (
          <div>
            <dt className="text-ink-muted">Semester</dt>
            <dd className="mt-0.5 font-medium text-ink">
              Semester {document.semester.number}
            </dd>
          </div>
        )}
        <div>
          <dt className="text-ink-muted">Submitted</dt>
          <dd className="mt-0.5 font-medium text-ink">
            {formatDate(document.uploaded_at)}
          </dd>
        </div>
        {document.file_size !== null && (
          <div>
            <dt className="text-ink-muted">File size</dt>
            <dd className="mt-0.5 font-medium text-ink">
              {formatFileSize(document.file_size)}
            </dd>
          </div>
        )}
        {document.approved_at && (
          <div>
            <dt className="text-ink-muted">Approved</dt>
            <dd className="mt-0.5 font-medium text-ink">
              {formatDate(document.approved_at)}
            </dd>
          </div>
        )}
      </dl>

      <div className="mt-4 border-t border-border pt-3">
        <Link
          to={`/documents/${document.id}`}
          className="inline-flex items-center gap-1 text-xs font-semibold text-brand-strong transition-colors hover:text-brand"
        >
          Open document details
          <Icon name="chevronRight" className="h-3.5 w-3.5" />
        </Link>
      </div>
    </Card>
  )
}

export default function MyContributionsPage() {
  const token = getAccessToken()
  const [page, setPage] = useState(1)

  const { data, error, loading, reload } = useApiQuery<
    DocumentPage<OwnerDocument>
  >(
    (signal) => {
      if (!token) {
        return Promise.reject(new ApiError(401, 'Authentication required.'))
      }
      return fetchMyUploads(token, signal, page, PAGE_SIZE)
    },
    [token, page],
  )

  return (
    <>
      <PageHeader
        eyebrow="My contributions"
        title="Shared uploads and their review status"
        description="Follow every shared resource you have submitted. Pending and rejected files stay private, and review reasons are shown here."
        crumbs={[{ label: 'Home', to: '/' }, { label: 'My contributions' }]}
      >
        <Link to="/upload" className={buttonClasses({ variant: 'primary' })}>
          <Icon name="upload" className="h-4 w-4" />
          Upload a resource
        </Link>
      </PageHeader>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        {loading && <LoadingState label="Loading your contributions…" />}

        {!loading && error && (
          <ErrorState
            message={error}
            onRetry={reload}
            backTo="/upload"
            backLabel="Upload a resource"
          />
        )}

        {!loading && !error && data && data.items.length === 0 && (
          <EmptyState
            icon="papers"
            title="No shared contributions yet"
            description="Upload notes, assignments, or previous year papers to submit them for review. Approved resources appear in the public repository for other students."
            action={
              <Link to="/upload" className={buttonClasses({ variant: 'primary' })}>
                <Icon name="upload" className="h-4 w-4" />
                Upload your first resource
              </Link>
            }
          />
        )}

        {!loading && !error && data && data.items.length > 0 && (
          <>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-ink-muted">
                <span className="font-medium text-ink">{data.total}</span>{' '}
                {data.total === 1 ? 'contribution' : 'contributions'}
              </p>
              <p className="text-xs text-ink-muted">
                Only approved shared documents appear publicly
              </p>
            </div>
            <ul className="grid gap-4 lg:grid-cols-2">
              {data.items.map((document) => (
                <li key={document.id} className="min-w-0">
                  <ContributionCard document={document} />
                </li>
              ))}
            </ul>

            <Pagination
              page={data.page}
              total={data.total}
              pageSize={data.page_size}
              onPageChange={setPage}
            />
          </>
        )}
      </section>
    </>
  )
}
