export type RedirectTarget = {
  pathname?: string
  search?: string
  hash?: string
}

function safePart(value: string | undefined, prefix: string): string {
  if (!value || !value.startsWith(prefix) || value.startsWith(`${prefix}${prefix}`)) {
    return ''
  }
  return value
}

/** Build a local-only redirect path from router location state. */
export function safeRedirectPath(target?: RedirectTarget | null): string {
  const pathname = target?.pathname
  if (!pathname || !pathname.startsWith('/') || pathname.startsWith('//')) {
    return '/'
  }

  return `${pathname}${safePart(target?.search, '?')}${safePart(target?.hash, '#')}`
}
