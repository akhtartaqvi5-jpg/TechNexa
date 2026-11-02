/**
 * Small JSON HTTP client for the TechNexa API.
 *
 * - Attaches the Bearer token when one is supplied.
 * - Converts FastAPI error bodies into a typed ``ApiError``.
 * - Notifies the auth provider when a request with a token returns 401, so an
 *   expired or revoked session is cleared consistently.
 */

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:8000'
).replace(/\/+$/, '')

type ApiErrorBody = {
  detail?: unknown
}

export class ApiError extends Error {
  readonly status: number
  readonly fieldErrors: string[]

  constructor(status: number, message: string, fieldErrors: string[] = []) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST'
  body?: unknown
  token?: string | null
  signal?: AbortSignal
}

let unauthorizedHandler: (() => void) | null = null

/** Register the callback invoked when an authenticated request gets a 401. */
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler
}

function messageFromDetail(detail: unknown): {
  message: string
  fieldErrors: string[]
} {
  if (typeof detail === 'string') {
    return { message: detail, fieldErrors: [] }
  }

  if (Array.isArray(detail)) {
    const fieldErrors = detail
      .map((item) => {
        if (typeof item === 'object' && item !== null) {
          const record = item as Record<string, unknown>
          if (typeof record.msg === 'string') {
            return record.msg.replace(/^Value error,\s*/i, '')
          }
        }
        return null
      })
      .filter((item): item is string => Boolean(item))

    return {
      message: fieldErrors[0] ?? 'Please check the submitted details.',
      fieldErrors,
    }
  }

  return { message: 'Something went wrong. Please try again.', fieldErrors: [] }
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`
  }

  let response: Response

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error
    }
    throw new ApiError(
      0,
      'Cannot reach the TechNexa server. Check that the backend is running.',
    )
  }

  if (response.status === 401 && options.token) {
    unauthorizedHandler?.()
  }

  if (!response.ok) {
    let body: ApiErrorBody | null = null

    try {
      body = (await response.json()) as ApiErrorBody
    } catch {
      body = null
    }

    const { message, fieldErrors } = messageFromDetail(body?.detail)

    if (response.status === 401 && !options.token) {
      throw new ApiError(401, 'Invalid email or password.', fieldErrors)
    }

    throw new ApiError(response.status, message, fieldErrors)
  }

  if (response.status === 204) {
    return undefined as T
  }

  return (await response.json()) as T
}
