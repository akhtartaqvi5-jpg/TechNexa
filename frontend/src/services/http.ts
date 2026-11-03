/**
 * Small JSON HTTP client for the TechNexa API.
 *
 * - Attaches the Bearer token when one is supplied.
 * - Converts FastAPI error bodies into a typed ``ApiError``.
 * - Notifies the auth provider when a request with a token returns 401, so an
 *   expired or revoked session is cleared consistently.
 * - Supports multipart form data and protected binary file responses.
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

type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE'

type RequestOptions = {
  method?: HttpMethod
  body?: unknown
  token?: string | null
  signal?: AbortSignal
}

export type BlobResponse = {
  blob: Blob
  filename: string | null
}

let unauthorizedHandler: (() => void) | null = null

/** Register the callback invoked when an authenticated request gets a 401. */
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler
}

/** Let non-fetch callers (such as upload XHR) clear an expired session. */
export function notifyUnauthorized(): void {
  unauthorizedHandler?.()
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

/** Convert a raw FastAPI error body into the shared typed error. */
export function apiErrorFromText(status: number, text: string): ApiError {
  let body: ApiErrorBody | null = null

  try {
    body = JSON.parse(text) as ApiErrorBody
  } catch {
    body = null
  }

  const { message, fieldErrors } = messageFromDetail(body?.detail)
  return new ApiError(status, message, fieldErrors)
}

function isFormData(value: unknown): value is FormData {
  return typeof FormData !== 'undefined' && value instanceof FormData
}

async function parseError(response: Response, hasToken: boolean): Promise<ApiError> {
  let body: ApiErrorBody | null = null

  try {
    body = (await response.json()) as ApiErrorBody
  } catch {
    body = null
  }

  const { message, fieldErrors } = messageFromDetail(body?.detail)

  if (response.status === 401 && !hasToken) {
    return new ApiError(401, 'Invalid email or password.', fieldErrors)
  }

  return new ApiError(response.status, message, fieldErrors)
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  const formData = isFormData(options.body)

  if (options.body !== undefined && !formData) {
    headers['Content-Type'] = 'application/json'
  }

  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`
  }

  let response: Response

  let requestBody: BodyInit | undefined
  if (options.body !== undefined) {
    requestBody = formData
      ? (options.body as FormData)
      : JSON.stringify(options.body)
  }

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: requestBody,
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
    throw await parseError(response, Boolean(options.token))
  }

  if (response.status === 204) {
    return undefined as T
  }

  return (await response.json()) as T
}

function filenameFromDisposition(disposition: string | null): string | null {
  if (!disposition) {
    return null
  }

  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(disposition)
  if (encoded?.[1]) {
    try {
      return decodeURIComponent(encoded[1])
    } catch {
      return encoded[1]
    }
  }

  const plain = /filename="?([^";]+)"?/i.exec(disposition)
  return plain?.[1] ?? null
}

/** Fetch a protected file as a Blob so Authorization headers can be sent. */
export async function apiRequestBlob(
  path: string,
  options: Omit<RequestOptions, 'body' | 'method'> = {},
): Promise<BlobResponse> {
  const headers: Record<string, string> = { Accept: '*/*' }

  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`
  }

  let response: Response

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: 'GET',
      headers,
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
    throw await parseError(response, Boolean(options.token))
  }

  return {
    blob: await response.blob(),
    filename: filenameFromDisposition(response.headers.get('content-disposition')),
  }
}
