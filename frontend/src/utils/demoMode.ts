import type { RuntimeConfig } from '../types/runtimeConfig'

/**
 * Pure helpers for demo-mode presentation.
 *
 * ``VITE_DEMO_MODE`` is only a build-time hint used before ``/api/config``
 * answers, or while the free backend is waking up. Once runtime configuration
 * is available it always wins, so the backend remains authoritative.
 */

export type DemoFeature = 'uploads' | 'accounts' | 'processing' | 'guestDownloads'

const FEATURE_FLAGS: Record<DemoFeature, keyof RuntimeConfig> = {
  uploads: 'uploads_enabled',
  accounts: 'accounts_enabled',
  processing: 'processing_enabled',
  guestDownloads: 'guest_downloads_enabled',
}

/** Interpret the optional Vite build-time hint. */
export function demoBuildHint(value: string | undefined): boolean {
  return value?.trim().toLowerCase() === 'true'
}

/** Resolve the effective demo mode, preferring the backend response. */
export function resolveDemoMode(
  config: RuntimeConfig | null,
  buildHint: boolean,
): boolean {
  return config ? config.demo_mode : buildHint
}

/**
 * Resolve one feature flag.
 *
 * Without a backend response, uploads/accounts/processing are assumed enabled
 * unless the build explicitly targets the demonstration. Guest downloads are
 * the opposite: they are only assumed available in a demo build.
 */
export function featureEnabled(
  config: RuntimeConfig | null,
  buildHint: boolean,
  feature: DemoFeature,
): boolean {
  if (config) {
    return config[FEATURE_FLAGS[feature]]
  }

  return feature === 'guestDownloads' ? buildHint : !buildHint
}

/** Stable message mirroring the backend's demo guard. */
export function demoUnavailableMessage(feature: string): string {
  return `${feature} is unavailable in the TechNexa demonstration. This is a read-only sample site.`
}

type GuestDownloadCandidate = {
  demoMode: boolean
  guestDownloadsEnabled: boolean
  isDemoDocument: boolean
  isApproved: boolean
  isPrivate: boolean
}

/**
 * Mirror the backend's narrow guest-download rule for presentation.
 *
 * The API still enforces this rule; the frontend uses it only to decide
 * whether to show a download action instead of a sign-in prompt.
 */
export function canGuestDownload({
  demoMode,
  guestDownloadsEnabled,
  isDemoDocument,
  isApproved,
  isPrivate,
}: GuestDownloadCandidate): boolean {
  return (
    demoMode &&
    guestDownloadsEnabled &&
    isDemoDocument &&
    isApproved &&
    !isPrivate
  )
}
