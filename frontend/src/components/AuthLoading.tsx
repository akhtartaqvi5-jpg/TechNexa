export default function AuthLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4">
      <div
        className="flex items-center gap-3 rounded-xl border border-white/10 bg-slate-900/70 px-5 py-4 text-sm text-slate-300"
        role="status"
        aria-live="polite"
      >
        <span
          className="h-4 w-4 animate-spin rounded-full border-2 border-cyan-400/30 border-t-cyan-400"
          aria-hidden="true"
        />
        Restoring your session…
      </div>
    </div>
  )
}
