"use client";

import { useState } from "react";
import { PhoneCall, ShieldCheck, Type } from "lucide-react";

export function Header() {
  const [largeText, setLargeText] = useState(false);

  const handleToggleLargeText = () => {
    const next = !largeText;
    setLargeText(next);
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("large-text", next);
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <a
          href="#main-content"
          className="flex items-center gap-2.5 text-slate-900 no-underline"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white shadow-xs">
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

        <nav
          aria-label="Primary navigation"
          className="flex flex-wrap items-center gap-2 sm:gap-2.5"
        >
          <button
            type="button"
            onClick={handleToggleLargeText}
            aria-pressed={largeText}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold transition-colors ${
              largeText
                ? "border-blue-700 bg-blue-50 text-blue-900"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
            }`}
          >
            <Type className="h-4 w-4" aria-hidden="true" />
            <span>{largeText ? "Normal text" : "A+ Larger text"}</span>
          </button>

          <a
            href="#about"
            className="inline-flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            About
          </a>

          <a
            href="#emergency-help"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-3.5 py-2 text-sm font-bold text-red-900 transition-colors hover:bg-red-100"
          >
            <PhoneCall className="h-4 w-4" aria-hidden="true" />
            <span>Emergency help</span>
          </a>
        </nav>
      </div>
    </header>
  );
}
