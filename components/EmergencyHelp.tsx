import { AlertTriangle, ExternalLink, PhoneCall, ShieldAlert } from "lucide-react";

export function EmergencyHelp() {
  return (
    <section
      id="emergency-help"
      aria-label="Emergency help and official India reporting resources"
      className="mx-auto max-w-4xl px-4 py-6 sm:px-6"
    >
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <div className="flex items-center gap-2.5 text-slate-900">
          <ShieldAlert className="h-6 w-6 text-red-700" aria-hidden="true" />
          <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
            Emergency help &amp; official reporting (India)
          </h2>
        </div>

        <p className="mt-2 text-sm text-slate-700 sm:text-base">
          If you have already sent money, shared credentials, or feel
          physically unsafe, use these official Indian resources right away.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-red-200 bg-red-50/60 p-4">
            <div className="flex items-center gap-2 text-red-900">
              <PhoneCall className="h-5 w-5 shrink-0" aria-hidden="true" />
              <h3 className="text-lg font-extrabold">1930</h3>
            </div>
            <p className="mt-1 text-sm font-semibold text-slate-900">
              Cyber financial fraud reporting
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
              Call 1930 immediately if you transferred money or suffered
              financial loss, along with contacting your bank. Note: 1930 is a
              fraud-reporting helpline, not a service to verify whether a caller
              is police.
            </p>
            <a
              href="tel:1930"
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800"
            >
              Call 1930
            </a>
          </div>

          <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4">
            <div className="flex items-center gap-2 text-blue-900">
              <ExternalLink className="h-5 w-5 shrink-0" aria-hidden="true" />
              <h3 className="text-lg font-extrabold">cybercrime.gov.in</h3>
            </div>
            <p className="mt-1 text-sm font-semibold text-slate-900">
              National Cyber Crime Reporting Portal
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
              Submit an online cybercrime complaint with transaction IDs,
              screenshots, and caller numbers. No tool or portal can guarantee
              that lost funds will be recovered.
            </p>
            <a
              href="https://cybercrime.gov.in"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <span>Open portal</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>

          <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-4">
            <div className="flex items-center gap-2 text-amber-950">
              <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
              <h3 className="text-lg font-extrabold">112</h3>
            </div>
            <p className="mt-1 text-sm font-semibold text-slate-900">
              Immediate physical emergency
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
              Call 112 immediately if someone is threatening your physical
              safety, coming to your home, or putting you in immediate danger.
            </p>
            <a
              href="tel:112"
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Call 112
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
