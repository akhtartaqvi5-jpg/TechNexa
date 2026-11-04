export default function AuthLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
      <div
        className="flex items-center gap-3 rounded-xl border border-border bg-surface px-5 py-4 text-sm text-ink-muted shadow-card"
        role="status"
        aria-live="polite"
      >
        <span
          className="h-4 w-4 animate-spin rounded-full border-2 border-brand/25 border-t-brand"
          aria-hidden="true"
        />
        Restoring your session…
      </div>
    </div>
  )
}
