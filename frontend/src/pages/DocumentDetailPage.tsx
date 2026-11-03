import { Link, useLocation, useParams } from 'react-router-dom'
import { ErrorState, LoadingState } from '../components/AsyncState'
import DocumentPreview from '../components/DocumentPreview'
import DocumentProcessingPanel from '../components/DocumentProcessingPanel'
import DocumentStatusBadge from '../components/DocumentStatusBadge'
import DownloadButton from '../components/DownloadButton'
import { Icon } from '../components/Icons'
import PageHeader from '../components/PageHeader'
import { useApiQuery } from '../hooks/useApiQuery'
import { useAuth } from '../hooks/useAuth'
import { fetchDocument } from '../services/catalogueApi'
import { fetchOwnerDocument } from '../services/documentsApi'
import { ApiError } from '../services/http'
import { getAccessToken } from '../services/tokenStorage'
import type { DocumentSummary, OwnerDocument } from '../types/documents'
import {
  documentTypeLabels,
  formatDate,
  formatFileSize,
} from '../utils/documentFormat'

type DetailData = {
  document: DocumentSummary | OwnerDocument
  ownerView: boolean
}

function isOwnerDocument(
  document: DocumentSummary | OwnerDocument,
): document is OwnerDocument {
  return 'original_filename' in document
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-white/5 py-2.5 last:border-0">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="text-right text-xs font-medium text-slate-200">{value}</dd>
    </div>
  )
}

export default function DocumentDetailPage() {
  const { documentId } = useParams()
  const location = useLocation()
  const { user } = useAuth()
  const token = getAccessToken()
  const parsed = Number(documentId)
  const validId = Number.isInteger(parsed) && parsed > 0
  const uploaded = Boolean(
    (location.state as { uploaded?: boolean } | null)?.uploaded,
  )

  const { data, error, loading, reload } = useApiQuery<DetailData>(
    async (signal) => {
      try {
        const document = await fetchDocument(parsed, signal)
        return { document, ownerView: false }
      } catch (publicError) {
        if (
          publicError instanceof ApiError &&
          publicError.status === 404 &&
          token
        ) {
          try {
            const document = await fetchOwnerDocument(parsed, token, signal)
            return { document, ownerView: true }
          } catch {
            throw new ApiError(
              404,
              'Document not found or you do not have access to it.',
            )
          }
        }

        if (publicError instanceof ApiError && publicError.status === 404) {
          throw new ApiError(
            404,
            'Document not found, or it is private and requires sign-in.',
          )
        }
        throw publicError
      }
    },
    [parsed, token],
  )

  if (!validId) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-20 sm:px-6 lg:px-8">
        <ErrorState
          message="That document link is not valid."
          backTo="/repository"
          backLabel="Back to repository"
        />
      </section>
    )
  }

  if (loading) {
    return (
      <section className="mx-auto max-w-4xl px-4 py-20 sm:px-6 lg:px-8">
        <LoadingState label="Loading document…" />
      </section>
    )
  }

  if (error || !data) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-20 sm:px-6 lg:px-8">
        <ErrorState
          message={error ?? 'This document is unavailable.'}
          onRetry={reload}
          backTo="/repository"
          backLabel="Back to repository"
        />
      </section>
    )
  }

  const document = data.document
  const ownerDocument = isOwnerDocument(document) ? document : null
  const isAdmin = user?.role === 'admin'
  const status = document.status
  const isApproved = status === 'approved'
  const previewAllowed = isApproved || isAdmin
  const downloadAllowed = isApproved || isAdmin
  const isPrivate = document.visibility === 'private'

  const disabledDownloadReason = downloadAllowed
    ? null
    : status === 'pending'
      ? 'Downloads become available after administrator approval.'
      : status === 'rejected'
        ? 'This document was rejected and is not available for download.'
        : 'This document has been removed and is no longer available.'

  return (
    <>
      <PageHeader
        eyebrow={isPrivate ? 'Private document' : 'Repository document'}
        title={document.title}
        description={
          document.subject
            ? `${documentTypeLabels[document.document_type]} · ${document.subject.name}`
            : `${documentTypeLabels[document.document_type]} · General resource`
        }
        crumbs={[
          { label: 'Home', to: '/' },
          { label: 'Repository', to: '/repository' },
          { label: document.title },
        ]}
      >
        <div className="flex flex-wrap items-center gap-3">
          <DocumentStatusBadge status={status} />
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-300">
            {isPrivate ? 'Private library' : 'Shared repository'}
          </span>
          {document.exam_year && (
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-300">
              Exam {document.exam_year}
            </span>
          )}
        </div>
      </PageHeader>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        {uploaded && (
          <div
            className="mb-5 rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-3.5 py-3 text-sm text-emerald-200"
            role="status"
          >
            Upload complete. {isPrivate
              ? 'This file is now in your private library.'
              : 'This shared file is pending administrator review.'}
          </div>
        )}

        {ownerDocument?.moderation_reason &&
          (status === 'rejected' || status === 'removed') && (
            <div
              className={`mb-5 rounded-lg border px-3.5 py-3 text-sm ${
                status === 'rejected'
                  ? 'border-rose-400/30 bg-rose-400/10 text-rose-100'
                  : 'border-slate-400/20 bg-slate-400/10 text-slate-200'
              }`}
              role="status"
            >
              <span className="font-semibold">
                {status === 'rejected' ? 'Rejection reason: ' : 'Removal reason: '}
              </span>
              {ownerDocument.moderation_reason}
            </div>
          )}

        <div className="grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-white">Document preview</h2>
              <Link
                to={isPrivate ? '/my-library' : '/repository'}
                className="text-xs font-semibold text-cyan-300 transition-colors hover:text-cyan-200"
              >
                {isPrivate ? 'Back to private library' : 'Back to repository'}
              </Link>
            </div>

            {previewAllowed ? (
              <DocumentPreview
                key={`${document.id}-${isAdmin ? 'admin' : 'view'}`}
                documentId={document.id}
                mimeType={document.mime_type}
                title={document.title}
                mode={isAdmin ? 'admin' : 'view'}
              />
            ) : (
              <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-6 py-12 text-center">
                <p className="text-sm font-semibold text-amber-100">
                  Preview unavailable
                </p>
                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-amber-100/75">
                  {status === 'pending'
                    ? 'This shared upload is waiting for administrator review. It becomes viewable after approval.'
                    : status === 'rejected'
                      ? 'This document was rejected during moderation and is not viewable.'
                      : 'This document has been removed and is no longer viewable.'}
                </p>
              </div>
            )}
          </div>

          <aside className="space-y-4">
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <h2 className="text-sm font-semibold text-white">Details</h2>
              <dl className="mt-3">
                <MetaRow
                  label="Type"
                  value={documentTypeLabels[document.document_type]}
                />
                <MetaRow
                  label="Subject"
                  value={
                    document.subject
                      ? `${document.subject.code} — ${document.subject.name}`
                      : 'General resource'
                  }
                />
                {document.branch && (
                  <MetaRow label="Branch" value={document.branch.name} />
                )}
                {document.semester && (
                  <MetaRow
                    label="Semester"
                    value={`Semester ${document.semester.number}`}
                  />
                )}
                {document.exam_year && (
                  <MetaRow label="Exam year" value={String(document.exam_year)} />
                )}
                {document.unit && (
                  <MetaRow label="Unit" value={document.unit} />
                )}
                <MetaRow label="Uploaded" value={formatDate(document.uploaded_at)} />
                {ownerDocument?.approved_at && (
                  <MetaRow
                    label="Approved"
                    value={formatDate(ownerDocument.approved_at)}
                  />
                )}
                {ownerDocument?.original_filename && (
                  <MetaRow
                    label="Original file"
                    value={ownerDocument.original_filename}
                  />
                )}
                {ownerDocument && (
                  <MetaRow
                    label="File size"
                    value={formatFileSize(ownerDocument.file_size)}
                  />
                )}
              </dl>
            </div>

            {document.description && (
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                <h2 className="text-sm font-semibold text-white">Description</h2>
                <p className="mt-2 text-sm leading-6 text-slate-400">
                  {document.description}
                </p>
              </div>
            )}

            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <h2 className="text-sm font-semibold text-white">Access</h2>
              <p className="mt-2 text-xs leading-5 text-slate-400">
                {isPrivate
                  ? 'Private files are available only to their owner and authorized administrators.'
                  : 'Approved shared files can be viewed by anyone. Downloads require a signed-in student account.'}
              </p>
              <div className="mt-4">
                <DownloadButton
                  documentId={document.id}
                  filename={ownerDocument?.original_filename ?? null}
                  disabledReason={disabledDownloadReason}
                />
              </div>
              {!user && isApproved && !isPrivate && (
                <p className="mt-2 text-xs text-slate-500">
                  You will be asked to sign in before the download starts.
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <h2 className="text-sm font-semibold text-white">Safety</h2>
              <p className="mt-2 text-xs leading-5 text-slate-400">
                Files are served only through authorized backend endpoints.
                Internal storage paths are never exposed.
              </p>
              <Link
                to="/upload"
                className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 transition-colors hover:text-cyan-200"
              >
                Upload your own resource
                <Icon name="chevronRight" className="h-3.5 w-3.5" />
              </Link>
            </div>
          </aside>
        </div>

        {user && (isAdmin || ownerDocument) && (
          <div className="mt-8">
            <DocumentProcessingPanel
              key={document.id}
              documentId={document.id}
              token={token}
              canReprocess={isAdmin || Boolean(ownerDocument)}
            />
          </div>
        )}
      </section>
    </>
  )
}
