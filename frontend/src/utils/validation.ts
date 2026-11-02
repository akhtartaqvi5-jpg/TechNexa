/** Client-side validation mirroring the backend rules. */

export function validateName(value: string): string | undefined {
  const trimmed = value.trim()

  if (!trimmed) {
    return 'Please enter your full name.'
  }

  if (trimmed.length < 2) {
    return 'Name must be at least 2 characters long.'
  }

  if (trimmed.length > 120) {
    return 'Name must be 120 characters or fewer.'
  }

  return undefined
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateEmail(value: string): string | undefined {
  const trimmed = value.trim()

  if (!trimmed) {
    return 'Please enter your email address.'
  }

  if (trimmed.length > 255) {
    return 'Email must be 255 characters or fewer.'
  }

  if (!EMAIL_PATTERN.test(trimmed)) {
    return 'Enter a valid email address, for example you@college.edu.'
  }

  return undefined
}

export function validatePassword(value: string): string | undefined {
  if (!value) {
    return 'Please enter a password.'
  }

  if (value.length < 8) {
    return 'Password must be at least 8 characters long.'
  }

  if (value.length > 128) {
    return 'Password must be 128 characters or fewer.'
  }

  if (!/[A-Za-z]/.test(value)) {
    return 'Password must contain at least one letter.'
  }

  if (!/\d/.test(value)) {
    return 'Password must contain at least one number.'
  }

  return undefined
}

/** Login only checks that a password was entered; strength is enforced at registration. */
export function validateLoginPassword(value: string): string | undefined {
  if (!value) {
    return 'Please enter your password.'
  }

  if (value.length > 128) {
    return 'Password must be 128 characters or fewer.'
  }

  return undefined
}

export function validateConfirmPassword(
  password: string,
  confirmation: string,
): string | undefined {
  if (!confirmation) {
    return 'Please confirm your password.'
  }

  if (password !== confirmation) {
    return 'Passwords do not match.'
  }

  return undefined
}
