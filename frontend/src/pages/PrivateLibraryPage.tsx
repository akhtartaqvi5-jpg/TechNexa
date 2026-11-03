import { useState } from 'react'
import { Link } from 'react-router-dom'
import { EmptyState, ErrorState, LoadingState } from '../components/AsyncState'
import DocumentProcessingBadge from '../components/DocumentProcessingBadge'
import DocumentStatusBadge from '../components/DocumentStatusBadge'
import DownloadButton from '../components/DownloadButton'
import { Icon } from '../components/Icons'
import PageHeader from '../components/PageHeader'
import { useApiQuery } from '../hooks/useApiQuery'
import { deletePrivateDocument, fetchMyLibrary } from '../services/documentsApi'
import { ApiError } from '../services/http'
import { getAccessToken } from '../services/tokenStorage'
import type { DocumentPage, OwnerDocument } from '../types/documents'
import { getErrorMessage } from '../utils/apiError'
import {
  documentTypeLabels,
  formatDate,
  formatFileSize,
} from '../utils/documentFormat'

function LibraryCard({
  document,
  confirming,
  deleting,
  onAskDelete,
  onCancelDelete,
  onConfirmDelete,
}: {
  document: OwnerDocument
  confirming: boolean
  deleting: boolean
  onAskDelete: () => void
  onCancelDelete: () => void
  onConfirmDelete: () => void
}) {
  return (
    <article className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
      <div className="flex flex-wrap items-center gap-2">
        <DocumentStatusBadge status={document.status} />
        <DocumentProcessingBadge status={document.processing_status} />
        <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-300">
          {documentTypeLabels[document.document_type]}
        </span>
        <span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-1 text-[11px] text-emerald-200">
          Private
        </span>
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

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-white/5 pt-3 text-xs text-slate-500">
        {document.branch && <span>{document.branch.code}</span>}
        {document.semester && <span>Semester {document.semester.number}</span>}
        <span>Uploaded {formatDate(document.uploaded_at)}</span>
        <span>{formatFileSize(document.file_size)}</span>
      </div>

      <div className="mt-4 flex flex-wrap items-start gap-2">
        <Link
          to={`/documents/${document.id}`}
          className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-white/30 hover:text-white"
        >
          <Icon name="search" className="h-3.5 w-3.5" />
          Preview
        </Link>
        <DownloadButton
          documentId={document.id}
          filename={document.original_filename}
          label="Download"
          className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-white/30 hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
        />

        {confirming ? (
          <span className="flex flex-wrap items-center gap-2 rounded-lg border border-rose-400/30 bg-rose-400/10 px-3 py-1.5">
            <span className="text-xs text-rose-100">Delete this file?</span>
            <button
              type="button"
              onClick={onConfirmDelete}
              disabled={deleting}
              className="rounded bg-rose-300 px-2.5 py-1 text-xs font-semibold text-rose-950 transition-colors hover:bg-rose-200 disabled:opacity-60"
            >
              {deleting ? 'Deleting…' : 'Yes, delete'}
            </button>
            <button
              type="button"
              onClick={onCancelDelete}
              disabled={deleting}
              className="text-xs font-semibold text-rose-100 transition-colors hover:text-white"
            >
              Cancel
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={onAskDelete}
            className="inline-flex items-center gap-2 rounded-lg border border-rose-400/20 px-3.5 py-2 text-xs font-semibold text-rose-200 transition-colors hover:border-rose-300/50 hover:text-rose-100"
          >
            Delete
          </button>
        )}
      </div>
    </article>
  )
}

export default function PrivateLibraryPage() {
  const token = getAccessToken()
  const [confirmingId, setConfirmingId] = useState<number | null>(null)
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const { data, error, loading, reload } = useApiQuery<
    DocumentPage<OwnerDocument>
  >(
    (signal) => {
      if (!token) {
        return Promise.reject(new ApiError(401, 'Authentication required.'))
      }
      return fetchMyLibrary(token, signal)
    },
    [token],
  )

  const handleDelete = async (documentId: number) => {
    if (!token || deletingId !== null) {
      return
    }

    setDeletingId(documentId)
    setActionError(null)

    try {
      await deletePrivateDocument(documentId, token)
      setConfirmingId(null)
      reload()
    } catch (deleteError) {
      setActionError(getErrorMessage(deleteError))
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Private library"
        title="Your personal study library"
        description="Private uploads are visible only to you and authorized administrators. They never appear in the shared repository or public search."
        crumbs={[{ label: 'Home', to: '/' }, { label: 'Private library' }]}
      >
        <Link
          to="/upload"
          className="inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-300"
        >
          <Icon name="arrow" className="h-4 w-4" />
          Upload a private file
        </Link>
      </PageHeader>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        {actionError && (
          <div
            className="mb-5 rounded-lg border border-rose-400/30 bg-rose-400/10 px-3.5 py-3 text-sm text-rose-200"
            role="alert"
          >
            {actionError}
          </div>
        )}

        {loading && <LoadingState label="Loading your private library…" />}

        {!loading && error && <ErrorState message={error} onRetry={reload} />}

        {!loading && !error && data && data.items.length === 0 && (
          <EmptyState
            icon="book"
            title="Your private library is empty"
            description="Upload notes or files with Private visibility to keep them in your personal library. Only you can view or download them."
            action={
              <Link
                to="/upload"
                className="inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-300"
              >
                <Icon name="arrow" className="h-4 w-4" />
                Upload a private file
              </Link>
            }
          />
        )}

        {!loading && !error && data && data.items.length > 0 && (
          <>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-slate-400">
                <span className="font-medium text-slate-200">{data.total}</span>{' '}
                private {data.total === 1 ? 'document' : 'documents'}
              </p>
              <p className="text-xs text-slate-500">
                Owner-only access is enforced by the backend
              </p>
            </div>
            <ul className="grid gap-4 lg:grid-cols-2">
              {data.items.map((document) => (
                <li key={document.id}>
                  <LibraryCard
                    document={document}
                    confirming={confirmingId === document.id}
                    deleting={deletingId === document.id}
                    onAskDelete={() => {
                      setConfirmingId(document.id)
                      setActionError(null)
                    }}
                    onCancelDelete={() => setConfirmingId(null)}
                    onConfirmDelete={() => handleDelete(document.id)}
                  />
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </>
  )
}
