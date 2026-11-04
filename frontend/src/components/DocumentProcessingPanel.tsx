import { useEffect, useState } from 'react'
import { useApiQuery } from '../hooks/useApiQuery'
import {
  fetchDocumentProcessingStatus,
  fetchExtractedPages,
  reprocessDocument,
} from '../services/documentsApi'
import { ApiError } from '../services/http'
import type {
  DocumentProcessingStatus,
  ExtractedPage,
  ExtractedPageList,
  PageProcessingStatus,
} from '../types/documents'
import { getErrorMessage } from '../utils/apiError'
import DocumentProcessingBadge from './DocumentProcessingBadge'
import { Icon } from './Icons'

const PAGE_SIZE = 10

const pageStatusConfig: Record<
  PageProcessingStatus,
  { label: string; className: string }
> = {
  completed: {
    label: 'Readable',
    className: 'border-success/30 bg-success-soft text-success',
  },
  needs_review: {
    label: 'Needs review',
    className: 'border-warning/30 bg-warning-soft text-warning-ink',
  },
  failed: {
    label: 'Failed',
    className: 'border-danger/30 bg-danger-soft text-danger',
  },
}

function methodLabel(page: ExtractedPage): string {
  if (page.extraction_method === 'pdf_text') {
    return 'Typed PDF text'
  }
  if (page.extraction_method === 'ocr') {
    return 'OCR'
  }
  return 'Not extracted'
}

function PageCard({ page }: { page: ExtractedPage }) {
  const pageStatus = pageStatusConfig[page.processing_status] ?? pageStatusConfig.failed
  const lowConfidence =
    page.confidence !== null && page.processing_status === 'needs_review'

  return (
    <article className="rounded-xl border border-border bg-surface-muted p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-semibold text-ink">Page {page.page_number}</h3>
        <span className="rounded-full border border-border bg-surface-muted px-2.5 py-1 text-[11px] text-ink-muted">
          {methodLabel(page)}
        </span>
        {page.confidence !== null && (
          <span
            className={`rounded-full border px-2.5 py-1 text-[11px] ${
              lowConfidence
                ? 'border-warning/30 bg-warning-soft text-warning-ink'
                : 'border-border bg-surface-muted text-ink-muted'
            }`}
          >
            {Math.round(page.confidence)}% confidence
          </span>
        )}
        <span
          className={`rounded-full border px-2.5 py-1 text-[11px] ${pageStatus.className}`}
        >
          {pageStatus.label}
        </span>
      </div>

      {page.error_message && (
        <p
          className={`mt-2 rounded-lg border px-3 py-2 text-xs ${
            page.processing_status === 'failed'
              ? 'border-danger/30 bg-danger-soft text-ink-muted'
              : 'border-warning/30 bg-warning-soft text-ink-muted'
          }`}
        >
          {page.error_message}
        </p>
      )}

      {page.extracted_text ? (
        <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-border bg-surface-muted px-3.5 py-3 font-sans text-sm leading-6 text-ink">
          {page.extracted_text}
        </pre>
      ) : (
        <p className="mt-3 rounded-lg border border-border bg-surface-muted px-3.5 py-3 text-sm text-ink-muted">
          No readable text was extracted from this page.
        </p>
      )}
    </article>
  )
}

type ProcessingData = {
  status: DocumentProcessingStatus
  pages: ExtractedPageList
}

export default function DocumentProcessingPanel({
  documentId,
  token,
  canReprocess = false,
}: {
  documentId: number
  token: string | null
  canReprocess?: boolean
}) {
  const [page, setPage] = useState(1)
  const [refreshKey, setRefreshKey] = useState(0)
  const [pollCount, setPollCount] = useState(0)
  const [reprocessing, setReprocessing] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  const { data, error, loading, reload } = useApiQuery<ProcessingData>(
    async (signal) => {
      if (!token) {
        throw new ApiError(401, 'Authentication required.')
      }
      const [status, pages] = await Promise.all([
        fetchDocumentProcessingStatus(documentId, token, signal),
        fetchExtractedPages(documentId, token, signal, page, PAGE_SIZE),
      ])
      return { status, pages }
    },
    [documentId, token, page, refreshKey],
  )

  useEffect(() => {
    if (!data) {
      return
    }
    const status = data.status.processing_status
    if ((status !== 'pending' && status !== 'processing') || pollCount >= 20) {
      return
    }
    const timer = window.setTimeout(() => {
      setPollCount((value) => value + 1)
      reload()
    }, 3000)
    return () => window.clearTimeout(timer)
  }, [data, pollCount, reload])

  const runReprocess = async () => {
    if (!token || reprocessing) {
      return
    }
    setReprocessing(true)
    setActionError(null)
    try {
      await reprocessDocument(documentId, token)
      setPage(1)
      setPollCount(0)
      setRefreshKey((value) => value + 1)
    } catch (reprocessError) {
      setActionError(getErrorMessage(reprocessError))
    } finally {
      setReprocessing(false)
    }
  }

  if (!token) {
    return null
  }

  const status = data?.status
  const pages = data?.pages
  const totalPageCount = pages?.total ?? 0
  const lastPage = Math.max(1, Math.ceil(totalPageCount / PAGE_SIZE))

  return (
    <section
      className="rounded-2xl border border-border bg-surface p-5 shadow-card"
      aria-labelledby="processing-heading"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="processing-heading" className="text-sm font-semibold text-ink">
            Text extraction
          </h2>
          <p className="mt-1 text-xs leading-5 text-ink-muted">
            Page-level text is generated locally with PyMuPDF and Tesseract OCR.
            Extracted text is visible only to the owner and administrators.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {status && <DocumentProcessingBadge status={status.processing_status} />}
          {canReprocess && (
            <button
              type="button"
              onClick={runReprocess}
              disabled={reprocessing || status?.processing_status === 'processing'}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Icon name="refresh" className="h-3.5 w-3.5" />
              {reprocessing ? 'Queuing…' : 'Reprocess text'}
            </button>
          )}
        </div>
      </div>

      {actionError && (
        <p
          className="mt-3 rounded-lg border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-xs text-danger"
          role="alert"
        >
          {actionError}
        </p>
      )}

      {loading && !data && (
        <p className="mt-4 text-sm text-ink-muted" role="status">
          Loading extraction details…
        </p>
      )}

      {error && !data && (
        <div className="mt-4 rounded-lg border border-danger/30 bg-danger-soft px-3.5 py-3 text-sm text-danger">
          <p role="alert">{error}</p>
          <button
            type="button"
            onClick={reload}
            className="mt-2 text-xs font-semibold text-ink underline decoration-danger/50 underline-offset-2"
          >
            Try again
          </button>
        </div>
      )}

      {status && (
        <>
          <div className="mt-4 grid gap-2 text-xs text-ink-muted sm:grid-cols-2 lg:grid-cols-4">
            <p className="rounded-lg border border-border bg-surface-muted px-3 py-2">
              <span className="block text-[11px] text-ink-muted">Pages</span>
              <span className="mt-0.5 block text-sm font-semibold text-ink">
                {status.page_count ?? status.pages_total}
              </span>
            </p>
            <p className="rounded-lg border border-border bg-surface-muted px-3 py-2">
              <span className="block text-[11px] text-ink-muted">Readable</span>
              <span className="mt-0.5 block text-sm font-semibold text-success">
                {status.pages_completed}
              </span>
            </p>
            <p className="rounded-lg border border-border bg-surface-muted px-3 py-2">
              <span className="block text-[11px] text-ink-muted">Needs review</span>
              <span className="mt-0.5 block text-sm font-semibold text-warning-ink">
                {status.pages_needs_review}
              </span>
            </p>
            <p className="rounded-lg border border-border bg-surface-muted px-3 py-2">
              <span className="block text-[11px] text-ink-muted">Failed pages</span>
              <span className="mt-0.5 block text-sm font-semibold text-danger">
                {status.pages_failed}
              </span>
            </p>
          </div>

          {status.processing_status === 'pending' && (
            <p className="mt-3 text-sm text-ink-muted" role="status">
              This document is queued for text extraction. This page refreshes
              automatically while processing runs.
            </p>
          )}
          {status.processing_status === 'processing' && (
            <p className="mt-3 flex items-center gap-2 text-sm text-ink-muted" role="status">
              <span
                className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-brand/25 border-t-brand"
                aria-hidden="true"
              />
              Extracting page text and running OCR where needed…
            </p>
          )}
          {status.processing_status === 'failed' && status.processing_error && (
            <p className="mt-3 rounded-lg border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-sm text-ink-muted">
              {status.processing_error}
            </p>
          )}
          {status.processing_status === 'completed' && (
            <p className="mt-3 text-sm text-ink-muted">
              Extraction finished on {status.pages_total} page
              {status.pages_total === 1 ? '' : 's'}.
              {status.pages_needs_review > 0
                ? ' Some pages need review because OCR confidence was low or no text was recognized.'
                : ''}
            </p>
          )}
          {!status.ocr_available && (
            <p className="mt-3 rounded-lg border border-warning/30 bg-warning-soft px-3.5 py-2.5 text-xs text-ink-muted">
              Tesseract OCR is not available on this server. Typed PDF text can
              still be extracted, but scanned pages and images cannot be read.
            </p>
          )}
        </>
      )}

      {pages && pages.items.length > 0 && (
        <div className="mt-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
              Extracted pages
            </h3>
            <p className="text-[11px] text-ink-muted">
              {totalPageCount} page{totalPageCount === 1 ? '' : 's'}
            </p>
          </div>

          <div className="space-y-3">
            {pages.items.map((item) => (
              <PageCard key={item.page_number} page={item} />
            ))}
          </div>

          {lastPage > 1 && (
            <div className="mt-3 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setPage((value) => Math.max(1, value - 1))}
                disabled={page <= 1}
                className="rounded-lg border border-border-strong bg-surface-muted px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-border-strong disabled:cursor-not-allowed disabled:opacity-50"
              >
                Previous
              </button>
              <span className="text-[11px] text-ink-muted">
                Page {page} of {lastPage}
              </span>
              <button
                type="button"
                onClick={() => setPage((value) => Math.min(lastPage, value + 1))}
                disabled={page >= lastPage}
                className="rounded-lg border border-border-strong bg-surface-muted px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-border-strong disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}

      {status &&
        status.processing_status === 'completed' &&
        (pages?.items.length ?? 0) === 0 && (
          <p className="mt-4 text-sm text-ink-muted">
            No page text is available for this document.
          </p>
        )}
    </section>
  )
}
