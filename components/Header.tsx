import { ShieldCheck, PhoneCall } from "lucide-react";

export function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <a
          href="#main-content"
          className="flex items-center gap-2.5 text-slate-900 no-underline"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white shadow-xs">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="flex flex-col">
            <span className="text-base font-bold tracking-tight sm:text-lg">
              BreakTheHook AI
            </span>
            <span className="hidden text-xs text-slate-600 sm:block">
              Recognize the scam. Break the pressure. Stay safe.
            </span>
          </span>
        </a>

        <nav aria-label="Primary navigation" className="flex items-center gap-2 sm:gap-3">
          <a
            href="#about"
            className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            About
          </a>
          <a
            href="#emergency-help"
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-800 transition-colors hover:bg-red-100"
          >
            <PhoneCall className="h-4 w-4" aria-hidden="true" />
            <span>Emergency help</span>
          </a>
        </nav>
      </div>
    </header>
  );
}
