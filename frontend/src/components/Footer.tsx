const year = new Date().getFullYear()

export default function Footer() {
  return (
    <footer className="border-t border-white/10 bg-slate-950">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
        <div>
          <p className="text-base font-semibold text-white">
            Tech<span className="text-cyan-400">Nexa</span>
          </p>
          <p className="mt-1 text-sm text-slate-400">
            Smarter Preparation. Stronger Engineering.
          </p>
        </div>

        <p className="text-xs text-slate-400">
          © {year} TechNexa · Phase 2 backend foundation · Built with React,
          TypeScript, Vite, Tailwind CSS, FastAPI, and SQLite.
        </p>
      </div>
    </footer>
  )
}
