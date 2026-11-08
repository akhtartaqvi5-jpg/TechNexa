import { useEffect, useMemo, useState } from 'react'
import { EmptyState, ErrorState, LoadingState } from '../components/AsyncState'
import Badge from '../components/Badge'
import Button from '../components/Button'
import Card from '../components/Card'
import DocumentPreview from '../components/DocumentPreview'
import DocumentProcessingBadge from '../components/DocumentProcessingBadge'
import DocumentProcessingPanel from '../components/DocumentProcessingPanel'
import DocumentStatusBadge from '../components/DocumentStatusBadge'
import { Icon } from '../components/Icons'
import Modal from '../components/Modal'
import PageHeader from '../components/PageHeader'
import Pagination from '../components/Pagination'
import { useApiQuery } from '../hooks/useApiQuery'
import { useToast } from '../hooks/useToast'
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
  DocumentStatus,
  ModerationHistory,
} from '../types/documents'
import { getErrorMessage } from '../utils/apiError'
import {
  documentTypeLabels,
  formatDate,
  formatFileSize,
} from '../utils/documentFormat'
import {
  MODERATION_TABS,
  moderationTabConfig,
} from '../utils/moderationTabs'
import type { ModerationTab } from '../utils/moderationTabs'

type ReasonAction = 'reject' | 'remove' | null

const PAGE_SIZE = 20

const statusLabels: Record<DocumentStatus, string> = {
  pending: 'Pending review',
  approved: 'Approved',
  rejected: 'Rejected',
  removed: 'Removed',
}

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
      className={`w-full min-w-0 rounded-xl border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
        selected
          ? 'border-brand/50 bg-brand-soft'
          : 'border-border bg-surface hover:border-border-strong hover:bg-surface-muted'
      }`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <DocumentStatusBadge status={document.status} />
        <DocumentProcessingBadge status={document.processing_status} />
        <span className="text-[11px] text-ink-muted">
          {documentTypeLabels[document.document_type]}
        </span>
      </div>
      <p className="mt-2 line-clamp-2 text-sm font-semibold break-words text-ink">
        {document.title}
      </p>
      <p className="mt-1 truncate text-xs text-ink-muted">
        {document.subject?.name ?? 'General resource'}
      </p>
      <p className="mt-1 truncate text-[11px] text-ink-muted">
        {document.owner.name} · {formatDate(document.uploaded_at)}
      </p>
    </button>
  )
}

function MetaItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium break-words text-ink">
        {value}
      </dd>
    </div>
  )
}

export default function AdminModerationPage() {
  const token = getAccessToken()
  const { showToast } = useToast()
  const [tab, setTab] = useState<ModerationTab>('pending')
  const [page, setPage] = useState(1)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [reasonAction, setReasonAction] = useState<ReasonAction>(null)
  const [approveOpen, setApproveOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [actionError, setActionError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [historyRefresh, setHistoryRefresh] = useState(0)

  const pending = useApiQuery<DocumentPage<AdminDocument>>(
    (signal) => {
      if (!token) {
        return Promise.reject(new ApiError(401, 'Authentication required.'))
      }
      return fetchPendingDocuments(token, signal, page, PAGE_SIZE)
    },
    [token, page],
  )

  const approved = useApiQuery<DocumentPage<AdminDocument>>(
    (signal) => {
      if (!token) {
        return Promise.reject(new ApiError(401, 'Authentication required.'))
      }
      return fetchAdminDocuments(token, 'approved', signal, page, PAGE_SIZE)
    },
    [token, page],
  )

  const rejected = useApiQuery<DocumentPage<AdminDocument>>(
    (signal) => {
      if (!token) {
        return Promise.reject(new ApiError(401, 'Authentication required.'))
      }
      return fetchAdminDocuments(token, 'rejected', signal, page, PAGE_SIZE)
    },
    [token, page],
  )

  const removed = useApiQuery<DocumentPage<AdminDocument>>(
    (signal) => {
      if (!token) {
        return Promise.reject(new ApiError(401, 'Authentication required.'))
      }
      return fetchAdminDocuments(token, 'removed', signal, page, PAGE_SIZE)
    },
    [token, page],
  )

  const activeQuery =
    tab === 'pending'
      ? pending
      : tab === 'approved'
        ? approved
        : tab === 'rejected'
          ? rejected
          : removed

  const tabTotals: Record<ModerationTab, number> = {
    pending: pending.data?.total ?? 0,
    approved: approved.data?.total ?? 0,
    rejected: rejected.data?.total ?? 0,
    removed: removed.data?.total ?? 0,
  }

  const tabConfig = moderationTabConfig(tab)

  const items = useMemo(
    () => activeQuery.data?.items ?? [],
    [activeQuery.data],
  )

  // An explicit selection wins; otherwise the first item in the active tab is shown.
  const selected = useMemo(() => {
    if (items.length === 0) {
      return null
    }
    return items.find((item) => item.id === selectedId) ?? items[0]
  }, [items, selectedId])

  const activeId = selected?.id ?? null
  const listLoading = activeQuery.loading
  const listError = activeQuery.error
  const reloadList = activeQuery.reload

  useEffect(() => {
    if (!activeQuery.data) {
      return
    }
    const lastPage = Math.max(
      1,
      Math.ceil(activeQuery.data.total / activeQuery.data.page_size),
    )
    if (page > lastPage) {
      // oxlint-disable-next-line react/set-state-in-effect
      setPage(lastPage)
    }
  }, [activeQuery.data, page])

  const reloadAll = () => {
    pending.reload()
    approved.reload()
    rejected.reload()
    removed.reload()
  }

  const history = useApiQuery<ModerationHistory>(
    (signal) => {
      if (activeId === null || !token) {
        return Promise.resolve({ document_id: activeId ?? 0, items: [] })
      }
      return fetchModerationHistory(activeId, token, signal)
    },
    [activeId, token, historyRefresh],
  )

  const closeDialogs = () => {
    if (busy) {
      return
    }
    setReasonAction(null)
    setApproveOpen(false)
    setReason('')
    setActionError(null)
  }

  const selectTab = (nextTab: ModerationTab) => {
    if (nextTab === tab) {
      return
    }
    setTab(nextTab)
    setPage(1)
    setSelectedId(null)
    setReasonAction(null)
    setApproveOpen(false)
    setReason('')
    setActionError(null)
  }

  const selectDocument = (documentId: number) => {
    setSelectedId(documentId)
    setReasonAction(null)
    setApproveOpen(false)
    setReason('')
    setActionError(null)
  }

  const runApprove = async () => {
    if (!token || !selected || busy) {
      return
    }

    const title = selected.title
    setBusy(true)
    setActionError(null)

    try {
      await approveDocument(selected.id, token)
      setApproveOpen(false)
      showToast(`“${title}” was approved and published.`, 'success')
      setHistoryRefresh((value) => value + 1)
      reloadAll()
    } catch (error) {
      setActionError(getErrorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  const runReasonAction = async () => {
    if (!token || !selected || !reasonAction || busy) {
      return
    }

    const trimmed = reason.trim()
    if (trimmed.length < 3) {
      setActionError('Provide a reason of at least 3 characters.')
      return
    }
    if (trimmed.length > 500) {
      setActionError('Keep the reason to 500 characters or fewer.')
      return
    }

    const title = selected.title
    const mode = reasonAction
    setBusy(true)
    setActionError(null)

    try {
      if (mode === 'reject') {
        await rejectDocument(selected.id, token, trimmed)
        showToast(`“${title}” was rejected. The owner can see your reason.`, 'success')
      } else {
        await removeDocument(selected.id, token, trimmed)
        showToast(`“${title}” was removed from the public repository.`, 'success')
      }
      setReasonAction(null)
      setReason('')
      setHistoryRefresh((value) => value + 1)
      reloadAll()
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
        description="Review shared uploads, preview files safely, and record a clear decision. Every approval, rejection, and removal is kept in the moderation history."
        crumbs={[
          { label: 'Home', to: '/' },
          { label: 'Admin' },
          { label: 'Moderation' },
        ]}
      >
        <div
          className="inline-flex flex-wrap gap-2 rounded-xl border border-border bg-surface p-1"
          role="group"
          aria-label="Moderation queue"
        >
          {MODERATION_TABS.map((candidate) => (
            <button
              key={candidate.id}
              type="button"
              onClick={() => selectTab(candidate.id)}
              aria-pressed={tab === candidate.id}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                tab === candidate.id
                  ? 'bg-brand-strong text-white'
                  : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
              }`}
            >
              {candidate.label} ({tabTotals[candidate.id]})
            </button>
          ))}
        </div>
      </PageHeader>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.8fr)]">
          <div className="min-w-0">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-ink">
                {tabConfig.heading}
              </h2>
              <div className="flex items-center gap-2">
                <span className="text-xs text-ink-muted">
                  {items.length} of {activeQuery.data?.total ?? 0} shown
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={reloadList}
                  disabled={listLoading}
                  aria-label="Refresh document list"
                  className="min-h-8 px-2"
                >
                  <Icon name="refresh" className="h-3.5 w-3.5" />
                  Refresh
                </Button>
              </div>
            </div>

            {listLoading && <LoadingState label="Loading documents…" />}
            {!listLoading && listError && (
              <ErrorState
                message={listError}
                onRetry={reloadList}
                backTo="/"
                backLabel="Back to home"
              />
            )}
            {!listLoading && !listError && items.length === 0 && (
              <EmptyState
                icon="papers"
                title={tabConfig.emptyTitle}
                description={tabConfig.emptyDescription}
              />
            )}

            {!listLoading && !listError && items.length > 0 && (
              <>
                <ul className="space-y-3">
                  {items.map((document) => (
                    <li key={document.id} className="min-w-0">
                      <ModerationListItem
                        document={document}
                        selected={document.id === selected?.id}
                        onSelect={() => selectDocument(document.id)}
                      />
                    </li>
                  ))}
                </ul>

                {activeQuery.data && (
                  <Pagination
                    page={activeQuery.data.page}
                    total={activeQuery.data.total}
                    pageSize={activeQuery.data.page_size}
                    onPageChange={setPage}
                  />
                )}
              </>
            )}
          </div>

          <div className="min-w-0">
            {!selected ? (
              <EmptyState
                icon="search"
                title="Select a document"
                description="Choose a document from the list to preview it, review its details, and record a moderation decision."
              />
            ) : (
              <div className="space-y-5">
                <Card className="p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <DocumentStatusBadge status={selected.status} />
                    <DocumentProcessingBadge
                      status={selected.processing_status}
                    />
                    <Badge tone="neutral">
                      {documentTypeLabels[selected.document_type]}
                    </Badge>
                    <Badge tone="neutral">
                      {formatFileSize(selected.file_size)}
                    </Badge>
                  </div>

                  <h2 className="mt-3 text-xl leading-snug font-semibold break-words text-ink">
                    {selected.title}
                  </h2>
                  <p className="mt-1 text-sm break-words text-ink-muted">
                    {selected.subject
                      ? `${selected.subject.code} — ${selected.subject.name}`
                      : 'General resource'}
                    {selected.branch ? ` · ${selected.branch.name}` : ''}
                    {selected.semester
                      ? ` · Semester ${selected.semester.number}`
                      : ''}
                  </p>

                  <dl className="mt-4 grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
                    <MetaItem
                      label="Uploader"
                      value={`${selected.owner.name} (${selected.owner.email})`}
                    />
                    <MetaItem
                      label="Uploaded"
                      value={formatDate(selected.uploaded_at)}
                    />
                    {selected.branch && (
                      <MetaItem
                        label="Branch"
                        value={`${selected.branch.code} — ${selected.branch.name}`}
                      />
                    )}
                    {selected.semester && (
                      <MetaItem
                        label="Semester"
                        value={`Semester ${selected.semester.number}`}
                      />
                    )}
                    {selected.exam_year && (
                      <MetaItem
                        label="Exam year"
                        value={String(selected.exam_year)}
                      />
                    )}
                    {selected.unit && (
                      <MetaItem label="Unit" value={selected.unit} />
                    )}
                    {selected.original_filename && (
                      <MetaItem
                        label="File"
                        value={selected.original_filename}
                      />
                    )}
                    {selected.approved_by && (
                      <MetaItem
                        label="Approved by"
                        value={selected.approved_by.name}
                      />
                    )}
                    {selected.approved_at && (
                      <MetaItem
                        label="Approved on"
                        value={formatDate(selected.approved_at)}
                      />
                    )}
                  </dl>

                  {selected.description && (
                    <div className="mt-4 rounded-lg border border-border bg-surface-muted px-3.5 py-3">
                      <p className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
                        Description
                      </p>
                      <p className="mt-1 text-sm leading-6 break-words text-ink-muted">
                        {selected.description}
                      </p>
                    </div>
                  )}

                  {selected.moderation_reason && (
                    <div className="mt-4 rounded-lg border border-border bg-surface-muted px-3.5 py-3">
                      <p className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
                        Latest moderation reason
                      </p>
                      <p className="mt-1 text-sm leading-6 break-words text-ink-muted">
                        {selected.moderation_reason}
                      </p>
                    </div>
                  )}
                </Card>

                <section aria-labelledby="admin-preview-heading">
                  <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                    <h2
                      id="admin-preview-heading"
                      className="text-sm font-semibold text-ink"
                    >
                      Safe preview
                    </h2>
                    <p className="text-xs text-ink-muted">
                      Only administrators can open this preview.
                    </p>
                  </div>
                  <DocumentPreview
                    key={`${selected.id}-${selected.status}`}
                    documentId={selected.id}
                    mimeType={selected.mime_type}
                    title={selected.title}
                    mode="admin"
                  />
                </section>

                <DocumentProcessingPanel
                  key={selected.id}
                  documentId={selected.id}
                  token={token}
                  canReprocess
                />

                <Card className="p-5">
                  <h2 className="text-sm font-semibold text-ink">
                    Moderation actions
                  </h2>

                  {selected.status === 'pending' && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        onClick={() => {
                          setApproveOpen(true)
                          setActionError(null)
                        }}
                        disabled={busy || reasonAction !== null}
                      >
                        <Icon name="check" className="h-4 w-4" />
                        Approve resource
                      </Button>
                      <Button
                        variant="danger"
                        onClick={() => {
                          setReasonAction('reject')
                          setReason('')
                          setActionError(null)
                        }}
                        disabled={busy || approveOpen}
                      >
                        <Icon name="close" className="h-4 w-4" />
                        Reject with reason
                      </Button>
                    </div>
                  )}

                  {selected.status === 'approved' && (
                    <div className="mt-3">
                      <Button
                        variant="danger"
                        onClick={() => {
                          setReasonAction('remove')
                          setReason('')
                          setActionError(null)
                        }}
                        disabled={busy}
                      >
                        <Icon name="trash" className="h-4 w-4" />
                        Remove with reason
                      </Button>
                    </div>
                  )}

                  {selected.status !== 'pending' &&
                    selected.status !== 'approved' && (
                      <p className="mt-3 text-sm leading-6 text-ink-muted">
                        This document is {statusLabels[selected.status].toLowerCase()}.
                        No further moderation action is available from this
                        panel.
                      </p>
                    )}
                </Card>

                <Card className="p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-ink">
                      Moderation history
                    </h2>
                    {history.loading && (
                      <span className="text-xs text-ink-muted" role="status">
                        Loading…
                      </span>
                    )}
                  </div>

                  {!history.loading && history.error && (
                    <div className="mt-3 rounded-lg border border-danger/30 bg-danger-soft px-3.5 py-3 text-sm text-danger">
                      <p role="alert">{history.error}</p>
                      <button
                        type="button"
                        onClick={history.reload}
                        className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold underline decoration-danger/40 underline-offset-2"
                      >
                        <Icon name="refresh" className="h-3.5 w-3.5" />
                        Try again
                      </button>
                    </div>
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
                                {statusLabels[entry.previous_status]} →{' '}
                                {statusLabels[entry.new_status]}
                              </p>
                              <p className="text-[11px] text-ink-muted">
                                {formatDate(entry.created_at)}
                              </p>
                            </div>
                            <p className="mt-1 text-[11px] text-ink-muted">
                              By {entry.admin_name ?? 'Unknown administrator'}
                            </p>
                            {entry.reason && (
                              <p className="mt-1 text-xs leading-5 break-words text-ink-muted">
                                {entry.reason}
                              </p>
                            )}
                          </li>
                        ))}
                      </ol>
                    )}
                </Card>
              </div>
            )}
          </div>
        </div>
      </section>

      <Modal
        open={approveOpen && selected !== null}
        onClose={closeDialogs}
        title="Approve this resource?"
        description={
          selected
            ? `“${selected.title}” will become visible in the public repository.`
            : undefined
        }
        footer={
          <>
            <Button
              variant="secondary"
              onClick={closeDialogs}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button onClick={runApprove} disabled={busy}>
              {busy ? (
                <>
                  <span
                    className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                  Approving…
                </>
              ) : (
                <>
                  <Icon name="check" className="h-4 w-4" />
                  Approve and publish
                </>
              )}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-sm leading-6 text-ink-muted">
            Other students will be able to find, preview, and download this
            resource. The decision is recorded in the moderation history.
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

      <Modal
        open={reasonAction !== null && selected !== null}
        onClose={closeDialogs}
        title={
          reasonAction === 'reject'
            ? 'Reject this resource?'
            : 'Remove this resource?'
        }
        description={
          selected
            ? `“${selected.title}” will be ${
                reasonAction === 'reject'
                  ? 'rejected and kept out of the public repository'
                  : 'removed from the public repository'
              }.`
            : undefined
        }
        footer={
          <>
            <Button
              variant="secondary"
              onClick={closeDialogs}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={runReasonAction}
              disabled={busy || reason.trim().length < 3}
            >
              {busy ? (
                <>
                  <span
                    className="h-4 w-4 animate-spin rounded-full border-2 border-danger/30 border-t-danger motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                  Saving…
                </>
              ) : reasonAction === 'reject' ? (
                'Confirm rejection'
              ) : (
                'Confirm removal'
              )}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div>
            <label
              htmlFor="moderation-reason"
              className="block text-sm font-medium text-ink"
            >
              {reasonAction === 'reject'
                ? 'Reason for rejection'
                : 'Reason for removal'}{' '}
              <span className="text-danger" aria-hidden="true">
                *
              </span>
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
                reasonAction === 'reject'
                  ? 'Explain why this upload cannot be approved'
                  : 'Explain why this approved document is being removed'
              }
              aria-invalid={actionError ? true : undefined}
              aria-describedby="moderation-reason-hint"
              className="mt-2 w-full rounded-lg border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle focus:border-danger focus:ring-2 focus:ring-danger/20 focus:outline-none"
            />
            <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
              <p id="moderation-reason-hint">
                3–500 characters. The owner will see this reason.
              </p>
              <p>{reason.length}/500</p>
            </div>
          </div>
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
