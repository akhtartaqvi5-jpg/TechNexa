import { apiRequest } from './http'
import type { AuthUser, LoginInput, LoginResponse, RegisterInput } from '../types/auth'

export function registerUser(input: RegisterInput): Promise<AuthUser> {
  return apiRequest<AuthUser>('/api/auth/register', {
    method: 'POST',
    body: input,
  })
}

export function loginUser(input: LoginInput): Promise<LoginResponse> {
  return apiRequest<LoginResponse>('/api/auth/login', {
    method: 'POST',
    body: input,
  })
}

export function fetchCurrentUser(
  token: string,
  signal?: AbortSignal,
): Promise<AuthUser> {
  return apiRequest<AuthUser>('/api/auth/me', { token, signal })
}

/**
 * Stateless JWT logout is client-side: the token is deleted from storage.
 * The endpoint is called so the flow is explicit, but the backend does not
 * keep a revocation list, so the token stays valid until it expires.
 */
export function logoutUser(token: string | null): Promise<void> {
  return apiRequest<void>('/api/auth/logout', {
    method: 'POST',
    token,
  })
}
