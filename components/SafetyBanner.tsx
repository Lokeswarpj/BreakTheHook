import { ShieldAlert } from "lucide-react";

export function SafetyBanner() {
  return (
    <div
      role="note"
      aria-label="Core safety reminder"
      className="mt-5 flex items-start gap-3 rounded-xl border-2 border-amber-300 bg-amber-50 px-4 py-4 text-left text-amber-950 shadow-xs sm:px-5"
    >
      <ShieldAlert
        className="mt-0.5 h-6 w-6 shrink-0 text-amber-700"
        aria-hidden="true"
      />
      <div className="space-y-1">
        <p className="text-base font-bold leading-snug sm:text-lg">
          Do not send money, share passwords or reveal OTPs because someone is
          threatening or pressuring you.
        </p>
        <p className="text-sm font-medium text-amber-900">
          Take a deep breath. Real Indian police never arrest people on a video
          call or ask for money.
        </p>
      </div>
    </div>
  );
}
