/**
 * Access-token storage.
 *
 * The token lives in sessionStorage rather than localStorage: it is cleared
 * when the tab closes and is not shared between tabs. Passwords and password
 * hashes are never stored in the browser.
 *
 * Trade-off: sessionStorage is readable by JavaScript, so a successful XSS
 * attack could steal the token. The backend remains the authority for every
 * protected action, and tokens expire after the configured lifetime.
 */

const STORAGE_KEY = 'technexa.auth.session'

export type StoredSession = {
  accessToken: string
  expiresAt: number
}

function isStoredSession(value: unknown): value is StoredSession {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const candidate = value as Record<string, unknown>
  return (
    typeof candidate.accessToken === 'string' &&
    candidate.accessToken.length > 0 &&
    typeof candidate.expiresAt === 'number' &&
    Number.isFinite(candidate.expiresAt)
  )
}

export function readSession(): StoredSession | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return null
    }

    const parsed: unknown = JSON.parse(raw)
    if (!isStoredSession(parsed)) {
      sessionStorage.removeItem(STORAGE_KEY)
      return null
    }

    if (parsed.expiresAt <= Date.now()) {
      sessionStorage.removeItem(STORAGE_KEY)
      return null
    }

    return parsed
  } catch {
    // Storage can be unavailable (privacy mode) or contain invalid JSON.
    return null
  }
}

export function writeSession(accessToken: string, expiresInSeconds: number): void {
  const expiresAt = Date.now() + Math.max(0, expiresInSeconds) * 1000

  try {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ accessToken, expiresAt } satisfies StoredSession),
    )
  } catch {
    // The app still works for this page view when storage is unavailable.
  }
}

export function clearSession(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ignore storage errors during logout.
  }
}

export function getAccessToken(): string | null {
  return readSession()?.accessToken ?? null
}

export function getSessionExpiry(): number | null {
  return readSession()?.expiresAt ?? null
}
