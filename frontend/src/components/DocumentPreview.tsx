import { useEffect, useState } from 'react'
import { fetchAdminPreview, fetchDocumentView } from '../services/documentsApi'
import { getAccessToken } from '../services/tokenStorage'
import { getErrorMessage, isAbortError } from '../utils/apiError'
import { buttonClasses } from './buttonStyles'
import { Icon } from './Icons'

type PreviewState = {
  url: string | null
  error: string | null
  requestKey: string | null
}

type DocumentPreviewProps = {
  documentId: number
  mimeType: string | null
  title: string
  mode?: 'view' | 'admin'
}

export default function DocumentPreview({
  documentId,
  mimeType,
  title,
  mode = 'view',
}: DocumentPreviewProps) {
  const [state, setState] = useState<PreviewState>({
    url: null,
    error: null,
    requestKey: null,
  })
  const [attempt, setAttempt] = useState(0)
  const requestKey = `${documentId}:${mode}:${attempt}`
  const loading = state.requestKey !== requestKey

  useEffect(() => {
    const controller = new AbortController()
    let objectUrl: string | null = null
    const key = `${documentId}:${mode}:${attempt}`

    const token = getAccessToken()
    const request =
      mode === 'admin'
        ? token
          ? fetchAdminPreview(documentId, token, controller.signal)
          : Promise.reject(new Error('Authentication required.'))
        : fetchDocumentView(documentId, token, controller.signal)

    request
      .then(({ blob }) => {
        if (controller.signal.aborted) {
          return
        }
        objectUrl = URL.createObjectURL(blob)
        setState({ url: objectUrl, error: null, requestKey: key })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || isAbortError(error)) {
          return
        }
        setState({
          url: null,
          error: getErrorMessage(error),
          requestKey: key,
        })
      })

    return () => {
      controller.abort()
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl)
      }
    }
  }, [documentId, mode, attempt])

  if (loading) {
    return (
      <div
        className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-xl border border-border bg-surface-muted px-6 py-12 text-sm text-ink-muted"
        role="status"
        aria-live="polite"
        aria-busy="true"
      >
        <span
          className="h-5 w-5 animate-spin rounded-full border-2 border-brand/25 border-t-brand motion-reduce:animate-none"
          aria-hidden="true"
        />
        <span>Preparing preview…</span>
        <span className="text-xs text-ink-subtle">
          The file is loaded securely for this page.
        </span>
      </div>
    )
  }

  if (state.error || !state.url) {
    return (
      <div
        className="rounded-xl border border-warning/30 bg-warning-soft px-6 py-10 text-center"
        role="alert"
      >
        <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-surface text-warning">
          <Icon name="alert" className="h-5 w-5" />
        </span>
        <p className="mt-4 text-sm font-semibold text-warning-ink">
          Preview unavailable
        </p>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-ink-muted">
          {state.error ??
            'This file could not be prepared for preview. You can try again or use the download action when it is available.'}
        </p>
        <button
          type="button"
          onClick={() => setAttempt((current) => current + 1)}
          className={`mt-5 ${buttonClasses({ variant: 'secondary', size: 'sm' })}`}
        >
          <Icon name="refresh" className="h-4 w-4" />
          Try again
        </button>
      </div>
    )
  }

  if (mimeType?.startsWith('application/pdf')) {
    return (
      <div className="overflow-hidden rounded-xl border border-border bg-surface-muted">
        <iframe
          src={state.url}
          title={`Preview of ${title}`}
          className="h-[60vh] min-h-80 w-full bg-surface sm:h-[70vh]"
        />
      </div>
    )
  }

  if (mimeType === 'image/png' || mimeType === 'image/jpeg') {
    return (
      <div className="rounded-xl border border-border bg-surface-muted p-3 sm:p-4">
        <img
          src={state.url}
          alt={`Preview of ${title}`}
          className="mx-auto max-h-[70vh] w-auto max-w-full rounded-lg object-contain"
        />
      </div>
    )
  }

  return (
    <div className="rounded-xl border border-border bg-surface px-6 py-10 text-center">
      <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted text-ink-muted">
        <Icon name="papers" className="h-5 w-5" />
      </span>
      <p className="mt-4 text-sm font-semibold text-ink">
        Preview is not available for this file type
      </p>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-ink-muted">
        This file cannot be opened in the browser. Use the download action when
        it is available to view it on your device.
      </p>
    </div>
  )
}
