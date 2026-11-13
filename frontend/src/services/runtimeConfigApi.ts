import { apiRequest } from './http'
import type { RuntimeConfig } from '../types/runtimeConfig'

/**
 * Read the public feature availability from the backend.
 *
 * This endpoint is unauthenticated and never exposes secrets. The response is
 * the authoritative source for whether accounts, uploads, processing, and
 * guest downloads are available.
 */
export function fetchRuntimeConfig(
  signal?: AbortSignal,
): Promise<RuntimeConfig> {
  return apiRequest<RuntimeConfig>('/api/config', { signal })
}
