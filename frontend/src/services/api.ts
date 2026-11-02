/**
 * TechNexa API service.
 *
 * The backend URL can be overridden with VITE_API_BASE_URL in a local .env
 * file. Only non-sensitive, public health data is requested here.
 */

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:8000'
).replace(/\/+$/, '')

export type HealthResponse = {
  status: string
  service: string
  version: string
  message: string
}

export async function fetchHealth(signal?: AbortSignal): Promise<HealthResponse> {
  const response = await fetch(`${API_BASE_URL}/api/health`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  })

  if (!response.ok) {
    throw new Error(`Backend health check failed with status ${response.status}`)
  }

  const data = (await response.json()) as HealthResponse

  if (data.status !== 'ok') {
    throw new Error('Backend reported an unhealthy status')
  }

  return data
}
