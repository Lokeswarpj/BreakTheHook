import { ShieldAlert } from "lucide-react";

export function SafetyBanner() {
  return (
    <div
      role="note"
      aria-label="Core safety reminder"
      className="mt-5 flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3.5 text-left text-amber-950 shadow-xs"
    >
      <ShieldAlert
        className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
        aria-hidden="true"
      />
      <p className="text-sm font-semibold leading-snug sm:text-base">
        Do not send money, share passwords or reveal OTPs because someone is
        threatening or pressuring you.
      </p>
    </div>
  );
}
