import { useMemo, useState } from 'react'
import { EmptyState, ErrorState, LoadingState } from '../components/AsyncState'
import DocumentPreview from '../components/DocumentPreview'
import DocumentProcessingBadge from '../components/DocumentProcessingBadge'
import DocumentProcessingPanel from '../components/DocumentProcessingPanel'
import DocumentStatusBadge from '../components/DocumentStatusBadge'
import { Icon } from '../components/Icons'
import PageHeader from '../components/PageHeader'
import { useApiQuery } from '../hooks/useApiQuery'
import {
  approveDocument,
  fetchAdminDocuments,
  fetchModerationHistory,
  fetchPendingDocuments,
  rejectDocument,
  removeDocument,
} from '../services/documentsApi'
import { ApiError } from '../services/http'
import { getAccessToken } from '../services/tokenStorage'
import type {
  AdminDocument,
  DocumentPage,
  ModerationHistory,
} from '../types/documents'
import { getErrorMessage } from '../utils/apiError'
import {
  documentTypeLabels,
  formatDate,
  formatFileSize,
} from '../utils/documentFormat'

type Tab = 'pending' | 'approved'
type ActionMode = 'reject' | 'remove' | null

function ModerationListItem({
  document,
  selected,
  onSelect,
}: {
  document: AdminDocument
  selected: boolean
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`w-full rounded-xl border p-4 text-left transition-colors ${
        selected
          ? 'border-brand/50 bg-brand-soft'
          : 'border-border bg-surface hover:border-border-strong'
      }`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <DocumentStatusBadge status={document.status} />
        <DocumentProcessingBadge status={document.processing_status} />
        <span className="text-[11px] text-ink-muted">
          {documentTypeLabels[document.document_type]}
        </span>
      </div>
      <p className="mt-2 line-clamp-2 text-sm font-semibold text-ink">
        {document.title}
      </p>
      <p className="mt-1 text-xs text-ink-muted">
        {document.subject?.name ?? 'General resource'}
      </p>
      <p className="mt-1 text-[11px] text-ink-muted">
        {document.owner.name} · {formatDate(document.uploaded_at)}
      </p>
    </button>
  )
}

export default function AdminModerationPage() {
  const token = getAccessToken()
  const [tab, setTab] = useState<Tab>('pending')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [actionMode, setActionMode] = useState<ActionMode>(null)
  const [reason, setReason] = useState('')
  const [actionError, setActionError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [historyRefresh, setHistoryRefresh] = useState(0)

  const pending = useApiQuery<DocumentPage<AdminDocument>>(
    (signal) => {
      if (!token) {
        return Promise.reject(new ApiError(401, 'Authentication required.'))
      }
      return fetchPendingDocuments(token, signal)
    },
    [token],
  )

  const approved = useApiQuery<DocumentPage<AdminDocument>>(
    (signal) => {
      if (!token) {
        return Promise.reject(new ApiError(401, 'Authentication required.'))
      }
      return fetchAdminDocuments(token, 'approved', signal)
    },
    [token],
  )

  const items = useMemo(
    () =>
      tab === 'pending' ? pending.data?.items ?? [] : approved.data?.items ?? [],
    [tab, pending.data, approved.data],
  )

  // Derive the active document from the list instead of auto-selecting it in
  // an effect. An explicit selection wins; otherwise the first item is shown.
  const selected = useMemo(() => {
    if (items.length === 0) {
      return null
    }
    return items.find((item) => item.id === selectedId) ?? items[0]
  }, [items, selectedId])

  const activeId = selected?.id ?? null
  const listLoading = tab === 'pending' ? pending.loading : approved.loading
  const listError = tab === 'pending' ? pending.error : approved.error
  const reloadList = tab === 'pending' ? pending.reload : approved.reload

  const history = useApiQuery<ModerationHistory>(
    (signal) => {
      if (activeId === null || !token) {
        return Promise.resolve({ document_id: activeId ?? 0, items: [] })
      }
      return fetchModerationHistory(activeId, token, signal)
    },
    [activeId, token, historyRefresh],
  )

  const resetActionState = () => {
    setActionMode(null)
    setReason('')
    setActionError(null)
  }

  const selectTab = (nextTab: Tab) => {
    if (nextTab === tab) {
      return
    }
    setTab(nextTab)
    setSelectedId(null)
    resetActionState()
  }

  const selectDocument = (documentId: number) => {
    setSelectedId(documentId)
    resetActionState()
  }

  const runAction = async () => {
    if (!token || !selected || busy) {
      return
    }

    if (actionMode && reason.trim().length < 3) {
      setActionError('Provide a reason of at least 3 characters.')
      return
    }

    setBusy(true)
    setActionError(null)

    try {
      if (actionMode === 'reject') {
        await rejectDocument(selected.id, token, reason.trim())
      } else if (actionMode === 'remove') {
        await removeDocument(selected.id, token, reason.trim())
      } else {
        await approveDocument(selected.id, token)
      }

      setActionMode(null)
      setReason('')
      setHistoryRefresh((value) => value + 1)
      pending.reload()
      approved.reload()
    } catch (error) {
      setActionError(getErrorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Document moderation"
        description="Review shared uploads, preview files safely, approve or reject with a reason, and remove previously approved resources. Every action is recorded in the moderation history."
        crumbs={[
          { label: 'Home', to: '/' },
          { label: 'Admin' },
          { label: 'Moderation' },
        ]}
      >
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => selectTab('pending')}
            aria-pressed={tab === 'pending'}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              tab === 'pending'
                ? 'bg-brand-strong text-white'
                : 'border border-border-strong bg-surface text-ink hover:bg-surface-muted'
            }`}
          >
            Pending review ({pending.data?.total ?? 0})
          </button>
          <button
            type="button"
            onClick={() => selectTab('approved')}
            aria-pressed={tab === 'approved'}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              tab === 'approved'
                ? 'bg-brand-strong text-white'
                : 'border border-border-strong bg-surface text-ink hover:bg-surface-muted'
            }`}
          >
            Approved ({approved.data?.total ?? 0})
          </button>
        </div>
      </PageHeader>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        {actionError && (
          <div
            className="mb-5 rounded-lg border border-danger/30 bg-danger-soft px-3.5 py-3 text-sm text-danger"
            role="alert"
          >
            {actionError}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.8fr)]">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink">
                {tab === 'pending' ? 'Waiting for review' : 'Approved documents'}
              </h2>
              <span className="text-xs text-ink-muted">{items.length} shown</span>
            </div>

            {listLoading && <LoadingState label="Loading documents…" />}
            {!listLoading && listError && (
              <ErrorState message={listError} onRetry={reloadList} />
            )}
            {!listLoading && !listError && items.length === 0 && (
              <EmptyState
                icon="papers"
                title={
                  tab === 'pending'
                    ? 'No pending uploads'
                    : 'No approved documents'
                }
                description={
                  tab === 'pending'
                    ? 'New shared uploads will appear here for review.'
                    : 'Approved shared documents appear here so they can be removed if needed.'
                }
              />
            )}

            {!listLoading && !listError && items.length > 0 && (
              <ul className="space-y-3">
                {items.map((document) => (
                  <li key={document.id}>
                    <ModerationListItem
                      document={document}
                      selected={document.id === selected?.id}
                      onSelect={() => selectDocument(document.id)}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            {!selected ? (
              <EmptyState
                icon="search"
                title="Select a document"
                description="Choose a document from the list to preview it and review its moderation history."
              />
            ) : (
              <div className="space-y-5">
                <div className="rounded-2xl border border-border bg-surface p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <DocumentStatusBadge status={selected.status} />
                    <span className="rounded-full border border-border bg-surface-muted px-2.5 py-1 text-[11px] text-ink-muted">
                      {documentTypeLabels[selected.document_type]}
                    </span>
                    <span className="rounded-full border border-border bg-surface-muted px-2.5 py-1 text-[11px] text-ink-muted">
                      {formatFileSize(selected.file_size)}
                    </span>
                  </div>

                  <h2 className="mt-3 text-xl font-semibold text-ink">
                    {selected.title}
                  </h2>
                  <p className="mt-1 text-sm text-ink-muted">
                    {selected.subject
                      ? `${selected.subject.code} — ${selected.subject.name}`
                      : 'General resource'}
                    {selected.branch ? ` · ${selected.branch.name}` : ''}
                    {selected.semester
                      ? ` · Semester ${selected.semester.number}`
                      : ''}
                  </p>

                  <div className="mt-4 grid gap-3 border-t border-border pt-4 text-xs text-ink-muted sm:grid-cols-2">
                    <p>
                      <span className="text-ink-muted">Uploader:</span>{' '}
                      {selected.owner.name} ({selected.owner.email})
                    </p>
                    <p>
                      <span className="text-ink-muted">Uploaded:</span>{' '}
                      {formatDate(selected.uploaded_at)}
                    </p>
                    {selected.exam_year && (
                      <p>
                        <span className="text-ink-muted">Exam year:</span>{' '}
                        {selected.exam_year}
                      </p>
                    )}
                    {selected.unit && (
                      <p>
                        <span className="text-ink-muted">Unit:</span>{' '}
                        {selected.unit}
                      </p>
                    )}
                    {selected.original_filename && (
                      <p>
                        <span className="text-ink-muted">File:</span>{' '}
                        {selected.original_filename}
                      </p>
                    )}
                    {selected.approved_by && (
                      <p>
                        <span className="text-ink-muted">Approved by:</span>{' '}
                        {selected.approved_by.name}
                      </p>
                    )}
                  </div>

                  {selected.description && (
                    <p className="mt-3 rounded-lg border border-border bg-surface-muted px-3.5 py-3 text-sm leading-6 text-ink-muted">
                      {selected.description}
                    </p>
                  )}

                  {selected.moderation_reason && (
                    <p className="mt-3 rounded-lg border border-border bg-surface-muted px-3.5 py-3 text-sm text-ink-muted">
                      <span className="font-semibold">Latest reason: </span>
                      {selected.moderation_reason}
                    </p>
                  )}
                </div>

                <div>
                  <h2 className="mb-3 text-sm font-semibold text-ink">
                    Safe preview
                  </h2>
                  <DocumentPreview
                    key={`${selected.id}-${selected.status}`}
                    documentId={selected.id}
                    mimeType={selected.mime_type}
                    title={selected.title}
                    mode="admin"
                  />
                </div>

                <DocumentProcessingPanel
                  key={selected.id}
                  documentId={selected.id}
                  token={token}
                  canReprocess
                />

                <div className="rounded-2xl border border-border bg-surface p-5">
                  <h2 className="text-sm font-semibold text-ink">
                    Moderation actions
                  </h2>

                  {selected.status === 'pending' && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={runAction}
                        disabled={busy || actionMode !== null}
                        className="inline-flex items-center gap-2 rounded-lg bg-success px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-success disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <Icon name="answers" className="h-4 w-4" />
                        {busy && actionMode === null ? 'Approving…' : 'Approve'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActionMode(actionMode === 'reject' ? null : 'reject')
                          setReason('')
                          setActionError(null)
                        }}
                        disabled={busy}
                        className="inline-flex items-center gap-2 rounded-lg border border-danger/30 bg-danger-soft px-4 py-2.5 text-sm font-semibold text-danger transition-colors hover:bg-danger/10 disabled:opacity-60"
                      >
                        Reject with reason
                      </button>
                    </div>
                  )}

                  {selected.status === 'approved' && (
                    <div className="mt-3">
                      <button
                        type="button"
                        onClick={() => {
                          setActionMode(actionMode === 'remove' ? null : 'remove')
                          setReason('')
                          setActionError(null)
                        }}
                        disabled={busy}
                        className="inline-flex items-center gap-2 rounded-lg border border-danger/30 bg-danger-soft px-4 py-2.5 text-sm font-semibold text-danger transition-colors hover:bg-danger/10 disabled:opacity-60"
                      >
                        Remove with reason
                      </button>
                    </div>
                  )}

                  {selected.status !== 'pending' &&
                    selected.status !== 'approved' && (
                      <p className="mt-3 text-sm text-ink-muted">
                        This document is {selected.status}. No further action is
                        available from this panel.
                      </p>
                    )}

                  {actionMode && (
                    <div className="mt-4 rounded-xl border border-danger/30 bg-danger-soft p-4">
                      <label
                        htmlFor="moderation-reason"
                        className="block text-sm font-medium text-ink"
                      >
                        {actionMode === 'reject'
                          ? 'Reason for rejection'
                          : 'Reason for removal'}{' '}
                        <span className="text-danger">*</span>
                      </label>
                      <textarea
                        id="moderation-reason"
                        value={reason}
                        onChange={(event) => {
                          setReason(event.target.value)
                          setActionError(null)
                        }}
                        rows={3}
                        maxLength={500}
                        placeholder={
                          actionMode === 'reject'
                            ? 'Explain why this upload cannot be approved'
                            : 'Explain why this approved document is being removed'
                        }
                        className="mt-2 w-full rounded-lg border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-danger focus:ring-2 focus:ring-danger/20 focus:outline-none"
                      />
                      <p className="mt-1 text-xs text-ink-muted">
                        3–500 characters. The reason is shown to the owner and
                        preserved in the moderation history.
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={runAction}
                          disabled={busy || reason.trim().length < 3}
                          className="rounded-lg bg-danger px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-danger/90 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {busy
                            ? 'Saving…'
                            : actionMode === 'reject'
                              ? 'Confirm rejection'
                              : 'Confirm removal'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActionMode(null)
                            setReason('')
                            setActionError(null)
                          }}
                          disabled={busy}
                          className="rounded-lg px-4 py-2 text-sm font-semibold text-ink-muted transition-colors hover:text-ink disabled:opacity-60"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-border bg-surface p-5">
                  <h2 className="text-sm font-semibold text-ink">
                    Moderation history
                  </h2>

                  {history.loading && (
                    <p className="mt-3 text-sm text-ink-muted">Loading history…</p>
                  )}
                  {!history.loading && history.error && (
                    <p className="mt-3 text-sm text-danger" role="alert">
                      {history.error}
                    </p>
                  )}
                  {!history.loading &&
                    !history.error &&
                    (history.data?.items.length ?? 0) === 0 && (
                      <p className="mt-3 text-sm text-ink-muted">
                        No moderation actions recorded yet.
                      </p>
                    )}
                  {!history.loading &&
                    !history.error &&
                    (history.data?.items.length ?? 0) > 0 && (
                      <ol className="mt-3 space-y-3">
                        {history.data?.items.map((entry) => (
                        <li
                          key={entry.id}
                          className="rounded-lg border border-border bg-surface-muted px-3.5 py-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs font-semibold text-ink">
                              {entry.previous_status} → {entry.new_status}
                            </p>
                            <p className="text-[11px] text-ink-muted">
                              {formatDate(entry.created_at)}
                            </p>
                          </div>
                          <p className="mt-1 text-[11px] text-ink-muted">
                            By {entry.admin_name ?? 'Unknown administrator'}
                          </p>
                          {entry.reason && (
                            <p className="mt-1 text-xs leading-5 text-ink-muted">
                              {entry.reason}
                            </p>
                          )}
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  )
}
