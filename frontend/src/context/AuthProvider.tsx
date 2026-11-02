import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { fetchCurrentUser, loginUser, logoutUser, registerUser } from '../services/authApi'
import { setUnauthorizedHandler } from '../services/http'
import {
  clearSession,
  getAccessToken,
  getSessionExpiry,
  readSession,
  writeSession,
} from '../services/tokenStorage'
import type { AuthStatus, AuthUser, LoginInput, RegisterInput } from '../types/auth'
import { AuthContext } from './authContext'

type AuthProviderProps = {
  children: ReactNode
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [status, setStatus] = useState<AuthStatus>(() =>
    readSession() ? 'loading' : 'anonymous',
  )

  const clearAuth = useCallback(() => {
    clearSession()
    setUser(null)
    setStatus('anonymous')
  }, [])

  // Any authenticated request that returns 401 ends the local session.
  useEffect(() => {
    setUnauthorizedHandler(clearAuth)
    return () => setUnauthorizedHandler(null)
  }, [clearAuth])

  // Restore the session on load and verify the token with the backend.
  useEffect(() => {
    const controller = new AbortController()
    const session = readSession()

    if (!session) {
      return () => controller.abort()
    }

    fetchCurrentUser(session.accessToken, controller.signal)
      .then((profile) => {
        setUser(profile)
        setStatus('authenticated')
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return
        }
        clearAuth()
      })

    return () => controller.abort()
  }, [clearAuth])

  // Expire the local session when the token's lifetime ends.
  useEffect(() => {
    if (status !== 'authenticated') {
      return
    }

    const expiresAt = getSessionExpiry()
    if (expiresAt === null) {
      return
    }

    const timer = window.setTimeout(clearAuth, Math.max(0, expiresAt - Date.now()))
    return () => window.clearTimeout(timer)
  }, [status, user, clearAuth])

  const login = useCallback(async (input: LoginInput) => {
    const response = await loginUser(input)
    writeSession(response.access_token, response.expires_in)
    setUser(response.user)
    setStatus('authenticated')
    return response.user
  }, [])

  const register = useCallback(async (input: RegisterInput) => {
    const profile = await registerUser(input)
    // Registration deliberately does not sign the student in automatically.
    return profile
  }, [])

  const logout = useCallback(async () => {
    const token = getAccessToken()

    try {
      await logoutUser(token)
    } catch {
      // Local logout must succeed even when the API is unreachable.
    } finally {
      clearAuth()
    }
  }, [clearAuth])

  const value = useMemo(
    () => ({ user, status, login, register, logout }),
    [user, status, login, register, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
