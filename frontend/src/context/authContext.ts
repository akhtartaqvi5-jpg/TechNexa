import { createContext } from 'react'
import type { AuthStatus, AuthUser, LoginInput, RegisterInput } from '../types/auth'

export type AuthContextValue = {
  user: AuthUser | null
  status: AuthStatus
  login: (input: LoginInput) => Promise<AuthUser>
  register: (input: RegisterInput) => Promise<AuthUser>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
