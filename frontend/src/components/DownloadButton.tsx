import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { fetchDocumentDownload } from '../services/documentsApi'
import { getAccessToken } from '../services/tokenStorage'
import { useAuth } from '../hooks/useAuth'
import { getErrorMessage } from '../utils/apiError'
import { buttonClasses } from './buttonStyles'

type DownloadButtonProps = {
  documentId: number
  filename: string | null
  label?: string
  disabledReason?: string | null
  className?: string
  /**
   * Allow an unauthenticated download. Only the backend-approved demo rule
   * should set this; the API still rejects anything outside that rule.
   */
  allowGuest?: boolean
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function DownloadButton({
  documentId,
  filename,
  label = 'Download',
  disabledReason = null,
  className = '',
  allowGuest = false,
}: DownloadButtonProps) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleClick = async () => {
    if (disabledReason || loading) {
      return
    }

    if (!user && !allowGuest) {
      navigate('/login', {
        state: {
          from: {
            pathname: location.pathname,
            search: location.search,
            hash: location.hash,
          },
          reason: 'Sign in to download this resource. Downloads are protected.',
        },
      })
      return
    }

    const token = getAccessToken()
    if (!token && !allowGuest) {
      navigate('/login', {
        state: {
          from: {
            pathname: location.pathname,
            search: location.search,
            hash: location.hash,
          },
          reason: 'Your session has ended. Sign in again to download.',
        },
      })
      return
    }

    setLoading(true)
    setError(null)

    try {
      const result = await fetchDocumentDownload(documentId, token)
      triggerDownload(result.blob, result.filename ?? filename ?? 'document')
    } catch (downloadError) {
      setError(getErrorMessage(downloadError))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={handleClick}
        disabled={Boolean(disabledReason) || loading}
        title={disabledReason ?? undefined}
        className={
          className ||
          buttonClasses({ variant: 'primary', size: 'md' })
        }
      >
        {loading ? (
          <>
            <span
              className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"
              aria-hidden="true"
            />
            Preparing…
          </>
        ) : (
          <>
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.7}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />
            </svg>
            {label}
          </>
        )}
      </button>

      {disabledReason && (
        <p className="mt-2 text-xs text-ink-muted">{disabledReason}</p>
      )}
      {error && (
        <p className="mt-2 text-xs font-medium text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
