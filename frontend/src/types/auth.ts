export type UserRole = 'student' | 'admin'

/** Safe user profile returned by the API. Never includes password data. */
export type AuthUser = {
  id: number
  name: string
  email: string
  role: UserRole
  created_at: string
}

export type LoginResponse = {
  access_token: string
  token_type: 'bearer'
  expires_in: number
  user: AuthUser
}

export type RegisterInput = {
  name: string
  email: string
  password: string
}

export type LoginInput = {
  email: string
  password: string
}

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous'
