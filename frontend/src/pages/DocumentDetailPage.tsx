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
import { useDemoMode } from '../hooks/useDemoMode'
import { fetchDocument } from '../services/catalogueApi'
import { fetchOwnerDocument } from '../services/documentsApi'
import { ApiError } from '../services/http'
import { getAccessToken } from '../services/tokenStorage'
import type { DocumentSummary, OwnerDocument } from '../types/documents'
import { canGuestDownload } from '../utils/demoMode'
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
    <div className="flex items-start justify-between gap-3 border-b border-border py-2.5 last:border-0">
      <dt className="shrink-0 text-xs text-ink-muted">{label}</dt>
      <dd className="min-w-0 max-w-[65%] text-right text-xs font-medium break-words text-ink">
        {value}
      </dd>
    </div>
  )
}

function previewKindLabel(mimeType: string | null): string | null {
  if (mimeType?.startsWith('application/pdf')) {
    return 'PDF'
  }
  if (mimeType === 'image/png') {
    return 'PNG image'
  }
  if (mimeType === 'image/jpeg') {
    return 'JPEG image'
  }
  return null
}

export default function DocumentDetailPage() {
  const { documentId } = useParams()
  const location = useLocation()
  const { user } = useAuth()
  const { demoMode, guestDownloadsEnabled } = useDemoMode()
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
  const isOwner = Boolean(ownerDocument)
  const previewAllowed =
    isApproved || isAdmin || (isOwner && status !== 'removed')
  const isPrivate = document.visibility === 'private'
  const kind = previewKindLabel(document.mime_type)
  const isDemoDocument = document.is_demo === true
  const guestDownloadAllowed = canGuestDownload({
    demoMode,
    guestDownloadsEnabled,
    isDemoDocument,
    isApproved,
    isPrivate,
  })
  const downloadAllowed = isApproved || isAdmin || guestDownloadAllowed

  const disabledDownloadReason = downloadAllowed
    ? null
    : status === 'pending'
      ? 'Downloads become available after administrator approval.'
      : status === 'rejected'
        ? 'This document was rejected and is not available for download.'
        : 'This document has been removed and is no longer available.'

  const signInState = {
    from: {
      pathname: location.pathname,
      search: location.search,
      hash: location.hash,
    },
    reason: 'Sign in to download this resource. Downloads are protected.',
  }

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
          ...(document.subject
            ? [
                {
                  label: document.subject.name,
                  to: `/subjects/${document.subject.id}`,
                },
              ]
            : []),
          { label: document.title },
        ]}
      >
        <div className="flex flex-wrap items-center gap-2">
          <DocumentStatusBadge status={status} />
          {isDemoDocument && (
            <span className="rounded-full border border-accent/30 bg-accent-soft px-3 py-1 text-xs font-medium text-accent-ink">
              Demo sample
            </span>
          )}
          <span className="rounded-full border border-border bg-surface-muted px-3 py-1 text-xs text-ink-muted">
            {isPrivate ? 'Private library' : 'Shared repository'}
          </span>
          {document.branch && (
            <span className="rounded-full border border-border bg-surface-muted px-3 py-1 text-xs text-ink-muted">
              {document.branch.code}
            </span>
          )}
          {document.semester && (
            <span className="rounded-full border border-border bg-surface-muted px-3 py-1 text-xs text-ink-muted">
              Semester {document.semester.number}
            </span>
          )}
          {document.exam_year && (
            <span className="rounded-full border border-border bg-surface-muted px-3 py-1 text-xs text-ink-muted">
              Exam {document.exam_year}
            </span>
          )}
        </div>
      </PageHeader>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        {uploaded && (
          <div
            className="mb-5 rounded-lg border border-success/30 bg-success-soft px-3.5 py-3 text-sm text-success"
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
                  ? 'border-danger/30 bg-danger-soft text-ink'
                  : 'border-border-strong bg-surface-muted text-ink'
              }`}
              role="status"
            >
              <span className="font-semibold">
                {status === 'rejected' ? 'Rejection reason: ' : 'Removal reason: '}
              </span>
              {ownerDocument.moderation_reason}
            </div>
          )}

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
          <div className="min-w-0">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold text-ink">Preview</h2>
                {kind && (
                  <span className="rounded-full border border-border bg-surface-muted px-2.5 py-1 text-[11px] font-medium text-ink-muted">
                    {kind}
                  </span>
                )}
              </div>
              {document.subject && (
                <Link
                  to={`/subjects/${document.subject.id}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-strong transition-colors hover:text-brand"
                >
                  Open subject
                  <Icon name="chevronRight" className="h-3.5 w-3.5" />
                </Link>
              )}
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
              <div className="rounded-xl border border-warning/30 bg-warning-soft px-6 py-12 text-center">
                <p className="text-sm font-semibold text-warning-ink">
                  Preview unavailable
                </p>
                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-ink-muted">
                  {status === 'pending'
                    ? 'This shared upload is waiting for administrator review. It becomes viewable after approval.'
                    : status === 'rejected'
                      ? 'This document was rejected during moderation and is not viewable.'
                      : 'This document has been removed and is no longer viewable.'}
                </p>
              </div>
            )}

            {document.description && (
              <div className="mt-6 rounded-2xl border border-border bg-surface p-5">
                <h2 className="text-sm font-semibold text-ink">About this resource</h2>
                <p className="mt-2 text-sm leading-6 text-ink-muted">
                  {document.description}
                </p>
              </div>
            )}
          </div>

          <aside className="min-w-0 space-y-4">
            <div className="rounded-2xl border border-border bg-surface p-5">
              <h2 className="text-sm font-semibold text-ink">Get this resource</h2>
              <p className="mt-2 text-xs leading-5 text-ink-muted">
                {demoMode && guestDownloadAllowed
                  ? 'This is a synthetic sample paper from the read-only demonstration. Approved demo files can be previewed and downloaded without an account.'
                  : isPrivate
                    ? 'Private files are available only to their owner and authorized administrators.'
                    : isApproved
                      ? 'Approved shared files can be previewed by anyone. Downloads require a signed-in student account.'
                      : 'This document is waiting for review. Owners can preview their own upload, and administrators can review it while moderation is in progress.'}
              </p>

              {!user && isApproved && !isPrivate && !guestDownloadAllowed ? (
                <div className="mt-4 rounded-xl border border-brand/25 bg-brand-soft p-4">
                  <p className="text-sm font-semibold text-brand-strong">
                    Sign in to download
                  </p>
                  <p className="mt-1 text-xs leading-5 text-ink-muted">
                    Downloads are protected. After signing in, you will return
                    to this document.
                  </p>
                  <Link
                    to="/login"
                    state={signInState}
                    className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand-strong px-4 text-sm font-semibold text-white transition-colors hover:bg-brand"
                  >
                    <Icon name="user" className="h-4 w-4" />
                    Sign in to download
                  </Link>
                </div>
              ) : (
                <div className="mt-4">
                  <DownloadButton
                    documentId={document.id}
                    filename={ownerDocument?.original_filename ?? null}
                    disabledReason={disabledDownloadReason}
                    allowGuest={guestDownloadAllowed}
                    className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand-strong px-4 text-sm font-semibold text-white transition-colors hover:bg-brand disabled:cursor-not-allowed disabled:opacity-55"
                  />
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-border bg-surface p-5">
              <h2 className="text-sm font-semibold text-ink">Details</h2>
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

            <nav
              aria-label="Related pages"
              className="rounded-2xl border border-border bg-surface p-5"
            >
              <h2 className="text-sm font-semibold text-ink">Continue browsing</h2>
              <ul className="mt-3 space-y-1">
                {document.subject && (
                  <li>
                    <Link
                      to={`/subjects/${document.subject.id}`}
                      className="flex items-center justify-between gap-3 rounded-lg px-2 py-2 text-sm text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
                    >
                      <span className="min-w-0 truncate">
                        Subject: {document.subject.name}
                      </span>
                      <Icon
                        name="chevronRight"
                        className="h-4 w-4 shrink-0"
                      />
                    </Link>
                  </li>
                )}
                {document.branch && document.semester && (
                  <li>
                    <Link
                      to={`/branches/${document.branch.id}/semesters/${document.semester.id}`}
                      className="flex items-center justify-between gap-3 rounded-lg px-2 py-2 text-sm text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
                    >
                      <span className="min-w-0 truncate">
                        Semester {document.semester.number} subjects
                      </span>
                      <Icon
                        name="chevronRight"
                        className="h-4 w-4 shrink-0"
                      />
                    </Link>
                  </li>
                )}
                {document.branch && (
                  <li>
                    <Link
                      to={`/branches/${document.branch.id}`}
                      className="flex items-center justify-between gap-3 rounded-lg px-2 py-2 text-sm text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
                    >
                      <span className="min-w-0 truncate">
                        {document.branch.name}
                      </span>
                      <Icon
                        name="chevronRight"
                        className="h-4 w-4 shrink-0"
                      />
                    </Link>
                  </li>
                )}
                <li>
                  <Link
                    to="/repository"
                    className="flex items-center justify-between gap-3 rounded-lg px-2 py-2 text-sm text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
                  >
                    <span className="min-w-0 truncate">Repository</span>
                    <Icon name="chevronRight" className="h-4 w-4 shrink-0" />
                  </Link>
                </li>
                <li>
                  <Link
                    to="/branches"
                    className="flex items-center justify-between gap-3 rounded-lg px-2 py-2 text-sm text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
                  >
                    <span className="min-w-0 truncate">All branches</span>
                    <Icon name="chevronRight" className="h-4 w-4 shrink-0" />
                  </Link>
                </li>
              </ul>
            </nav>

            <div className="rounded-2xl border border-border bg-surface p-5">
              <h2 className="text-sm font-semibold text-ink">
                {demoMode ? 'About this sample' : 'Sharing and safety'}
              </h2>
              <p className="mt-2 text-xs leading-5 text-ink-muted">
                {demoMode
                  ? 'This file is synthetic sample content baked into the demonstration image. It is not a real examination paper, and uploads are disabled.'
                  : 'Files are checked during upload, and only approved shared documents appear in the public repository.'}
              </p>
              {!demoMode && (
                <Link
                  to="/upload"
                  className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-brand-strong transition-colors hover:text-brand"
                >
                  Upload your own resource
                  <Icon name="chevronRight" className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          </aside>
        </div>

        {!demoMode && user && (isAdmin || ownerDocument) && (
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
