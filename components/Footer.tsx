import { ExternalLink, Lock, ShieldCheck } from "lucide-react";

export function Footer() {
  return (
    <>
      <section
        id="about"
        aria-label="About BreakTheHook AI, privacy, and limitations"
        className="mx-auto max-w-4xl px-4 py-4 sm:px-6"
      >
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex items-center gap-2 text-slate-900">
            <Lock className="h-5 w-5 text-blue-700" aria-hidden="true" />
            <h2 className="text-lg font-bold sm:text-xl">
              How BreakTheHook AI protects you &amp; its limits
            </h2>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 text-sm text-slate-700 sm:grid-cols-3">
            <div className="rounded-xl bg-slate-50 p-4">
              <h3 className="font-bold text-slate-900">HOOK-Stage Focus</h3>
              <p className="mt-1.5 leading-relaxed">
                Designed specifically to interrupt the manipulation hook in
                digital-arrest and police impersonation calls before you pay or
                share secrets.
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4">
              <h3 className="font-bold text-slate-900">Privacy &amp; Redaction</h3>
              <p className="mt-1.5 leading-relaxed">
                Recognizable OTPs, PINs, cards, bank accounts, and Aadhaar
                numbers are masked locally before the redacted text is sent to
                Google Gemini. No database or local storage is used, though
                automated masking cannot guarantee full anonymization.
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4">
              <h3 className="font-bold text-slate-900">Clear Limitations</h3>
              <p className="mt-1.5 leading-relaxed">
                BreakTheHook AI does not verify caller identities, detect
                deepfakes, monitor phone calls, or automatically block bank
                payments. Always verify claims independently.
              </p>
            </div>
          </div>
        </div>
      </section>

      <footer className="mt-8 border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-slate-900">
              <ShieldCheck className="h-5 w-5 text-blue-700" aria-hidden="true" />
              <span className="font-bold">BreakTheHook AI</span>
              <span className="text-xs text-slate-600">
                Digital-Arrest Prevention (HOOK Stage)
              </span>
            </div>

            <a
              href="https://cybercrime.gov.in"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-800 hover:underline"
            >
              <span>National Cyber Crime Portal (cybercrime.gov.in)</span>
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>

          <p className="mt-4 text-xs leading-relaxed text-slate-600">
            BreakTheHook AI provides precautionary guidance, not verified caller
            identification or a guarantee of safety. Independently confirm
            suspicious claims using official sources.
          </p>
        </div>
      </footer>
    </>
  );
}
