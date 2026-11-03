import { useEffect, useState } from 'react'
import { fetchAdminPreview, fetchDocumentView } from '../services/documentsApi'
import { getAccessToken } from '../services/tokenStorage'
import { getErrorMessage, isAbortError } from '../utils/apiError'

type PreviewState = {
  url: string | null
  loading: boolean
  error: string | null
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
    loading: true,
    error: null,
  })

  useEffect(() => {
    const controller = new AbortController()
    let objectUrl: string | null = null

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
        setState({ url: objectUrl, loading: false, error: null })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || isAbortError(error)) {
          return
        }
        setState({ url: null, loading: false, error: getErrorMessage(error) })
      })

    return () => {
      controller.abort()
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl)
      }
    }
  }, [documentId, mode])

  if (state.loading) {
    return (
      <div
        className="flex min-h-64 items-center justify-center gap-3 rounded-xl border border-white/10 bg-slate-950/60 px-6 py-12 text-sm text-slate-300"
        role="status"
        aria-live="polite"
      >
        <span
          className="h-4 w-4 animate-spin rounded-full border-2 border-cyan-400/30 border-t-cyan-400"
          aria-hidden="true"
        />
        Loading preview…
      </div>
    )
  }

  if (state.error || !state.url) {
    return (
      <div
        className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-5 py-8 text-center text-sm text-amber-100"
        role="status"
      >
        <p className="font-semibold">Preview unavailable</p>
        <p className="mt-1 text-amber-100/80">
          {state.error ?? 'This file cannot be previewed right now.'}
        </p>
      </div>
    )
  }

  if (mimeType === 'application/pdf') {
    return (
      <iframe
        src={state.url}
        title={`Preview of ${title}`}
        className="h-[65vh] min-h-80 w-full rounded-xl border border-white/10 bg-slate-950"
      />
    )
  }

  if (mimeType === 'image/png' || mimeType === 'image/jpeg') {
    return (
      <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
        <img
          src={state.url}
          alt={`Preview of ${title}`}
          className="mx-auto max-h-[65vh] w-auto max-w-full rounded-lg object-contain"
        />
      </div>
    )
  }

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] px-5 py-8 text-center text-sm text-slate-300">
      This file type cannot be previewed in the browser. Use the download
      action when it is available.
    </div>
  )
}
