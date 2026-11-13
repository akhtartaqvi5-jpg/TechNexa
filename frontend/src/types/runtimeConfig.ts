/**
 * Public runtime feature flags returned by ``GET /api/config``.
 *
 * The backend is authoritative for these values. The frontend uses them only
 * to present the demonstration correctly and to avoid offering actions that
 * the API will reject.
 */
export type RuntimeConfig = {
  demo_mode: boolean
  uploads_enabled: boolean
  accounts_enabled: boolean
  processing_enabled: boolean
  guest_downloads_enabled: boolean
}
