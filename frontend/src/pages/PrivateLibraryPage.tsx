import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { EmptyState, ErrorState, LoadingState } from '../components/AsyncState'
import Badge from '../components/Badge'
import Button from '../components/Button'
import Card from '../components/Card'
import DownloadButton from '../components/DownloadButton'
import { Icon } from '../components/Icons'
import Modal from '../components/Modal'
import PageHeader from '../components/PageHeader'
import Pagination from '../components/Pagination'
import { buttonClasses } from '../components/buttonStyles'
import { useApiQuery } from '../hooks/useApiQuery'
import { useToast } from '../hooks/useToast'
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

const PAGE_SIZE = 20

function LibraryCard({
  document,
  onAskDelete,
}: {
  document: OwnerDocument
  onAskDelete: () => void
}) {
  return (
    <Card className="flex h-full min-w-0 flex-col p-5 transition-colors hover:border-border-strong">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="success" dot>
          Private
        </Badge>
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
        <p className="mt-2 line-clamp-2 text-sm leading-6 text-ink-muted">
          {document.description}
        </p>
      )}

      <dl className="mt-4 grid gap-x-4 gap-y-2 border-t border-border pt-4 text-xs sm:grid-cols-2">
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
          <dt className="text-ink-muted">Uploaded</dt>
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
        {document.original_filename && (
          <div className="sm:col-span-2">
            <dt className="text-ink-muted">File</dt>
            <dd className="mt-0.5 font-medium break-all text-ink">
              {document.original_filename}
            </dd>
          </div>
        )}
      </dl>

      <div className="mt-auto flex flex-wrap items-start gap-2 border-t border-border pt-4">
        <Link
          to={`/documents/${document.id}`}
          className={buttonClasses({
            variant: 'secondary',
            size: 'sm',
            className: 'min-h-9 px-3 text-xs',
          })}
        >
          <Icon name="eye" className="h-3.5 w-3.5" />
          Preview
        </Link>
        <DownloadButton
          documentId={document.id}
          filename={document.original_filename}
          label="Download"
          className={buttonClasses({
            variant: 'secondary',
            size: 'sm',
            className: 'min-h-9 px-3 text-xs',
          })}
        />
        <Button
          variant="danger"
          size="sm"
          onClick={onAskDelete}
          className="min-h-9 px-3 text-xs"
        >
          <Icon name="trash" className="h-3.5 w-3.5" />
          Delete
        </Button>
      </div>
    </Card>
  )
}

export default function PrivateLibraryPage() {
  const token = getAccessToken()
  const { showToast } = useToast()
  const [page, setPage] = useState(1)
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
      return fetchMyLibrary(token, signal, page, PAGE_SIZE)
    },
    [token, page],
  )

  useEffect(() => {
    if (!data) {
      return
    }
    const lastPage = Math.max(1, Math.ceil(data.total / PAGE_SIZE))
    if (page > lastPage) {
      // oxlint-disable-next-line react/set-state-in-effect
      setPage(lastPage)
    }
  }, [data, page])

  const confirmingDocument =
    data?.items.find((document) => document.id === confirmingId) ?? null

  const closeDeleteDialog = () => {
    if (deletingId !== null) {
      return
    }
    setConfirmingId(null)
    setActionError(null)
  }

  const handleDelete = async (documentId: number) => {
    if (!token || deletingId !== null) {
      return
    }

    setDeletingId(documentId)
    setActionError(null)

    try {
      await deletePrivateDocument(documentId, token)
      setConfirmingId(null)
      showToast('File deleted from your private library.', 'success')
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
        description="Keep notes and files that are just for you. Private uploads never appear in the shared repository or public search."
        crumbs={[{ label: 'Home', to: '/' }, { label: 'Private library' }]}
      >
        <Link to="/upload" className={buttonClasses({ variant: 'primary' })}>
          <Icon name="upload" className="h-4 w-4" />
          Upload a private file
        </Link>
      </PageHeader>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-success/30 bg-success-soft px-4 py-3.5 sm:px-5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface text-success">
            <Icon name="book" className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">
              Only you can access the resources in your private library.
            </p>
            <p className="mt-1 text-xs leading-5 text-ink-muted">
              They are never shown in public search, the shared repository, or
              another student's account.
            </p>
          </div>
        </div>

        {actionError && confirmingId === null && (
          <div
            className="mb-5 flex items-start gap-3 rounded-lg border border-danger/30 bg-danger-soft px-3.5 py-3 text-sm text-danger"
            role="alert"
          >
            <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="leading-6">{actionError}</span>
          </div>
        )}

        {loading && <LoadingState label="Loading your private library…" />}

        {!loading && error && (
          <ErrorState
            message={error}
            onRetry={reload}
            backTo="/upload"
            backLabel="Upload a private file"
          />
        )}

        {!loading && !error && data && data.items.length === 0 && (
          <EmptyState
            icon="book"
            title="Your private library is empty"
            description="Choose Private when uploading a file to keep it here. Only you can open it, and it never appears in public search."
            action={
              <Link to="/upload" className={buttonClasses({ variant: 'primary' })}>
                <Icon name="upload" className="h-4 w-4" />
                Upload a private file
              </Link>
            }
          />
        )}

        {!loading && !error && data && data.items.length > 0 && (
          <>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-ink-muted">
                <span className="font-medium text-ink">{data.total}</span>{' '}
                private {data.total === 1 ? 'document' : 'documents'}
              </p>
              <p className="text-xs text-ink-muted">
                Not visible to other students
              </p>
            </div>
            <ul className="grid gap-4 lg:grid-cols-2">
              {data.items.map((document) => (
                <li key={document.id} className="min-w-0">
                  <LibraryCard
                    document={document}
                    onAskDelete={() => {
                      setConfirmingId(document.id)
                      setActionError(null)
                    }}
                  />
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

      <Modal
        open={confirmingDocument !== null}
        onClose={closeDeleteDialog}
        title="Delete this private file?"
        description={
          confirmingDocument
            ? `“${confirmingDocument.title}” will be removed from your private library.`
            : undefined
        }
        footer={
          <>
            <Button
              variant="secondary"
              onClick={closeDeleteDialog}
              disabled={deletingId !== null}
            >
              Keep file
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (confirmingDocument) {
                  handleDelete(confirmingDocument.id)
                }
              }}
              disabled={deletingId !== null}
            >
              {deletingId !== null ? (
                <>
                  <span
                    className="h-4 w-4 animate-spin rounded-full border-2 border-danger/30 border-t-danger motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                  Deleting…
                </>
              ) : (
                <>
                  <Icon name="trash" className="h-4 w-4" />
                  Delete file
                </>
              )}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-sm leading-6 text-ink-muted">
            This removes the file from your library and from any direct link you
            have saved. It cannot be undone.
          </p>
          {actionError && (
            <p
              className="rounded-lg border border-danger/30 bg-danger-soft px-3.5 py-3 text-sm text-danger"
              role="alert"
            >
              {actionError}
            </p>
          )}
        </div>
      </Modal>
    </>
  )
}
