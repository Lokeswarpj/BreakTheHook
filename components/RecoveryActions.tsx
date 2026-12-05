import { AlertTriangle, ExternalLink, KeyRound, PhoneOff, ShieldAlert } from "lucide-react";
import type { RecoveryGuidance } from "@/lib/types";

interface RecoveryActionsProps {
  recovery: RecoveryGuidance;
  heading?: string;
}

export function RecoveryActions({
  recovery,
  heading = "Immediate protective & recovery steps",
}: RecoveryActionsProps) {
  if (recovery.actions.length === 0) {
    return null;
  }

  return (
    <section
      aria-label={heading}
      className="mt-5 space-y-3 rounded-2xl border border-red-200 bg-red-50/70 p-4 sm:p-5"
    >
      <div className="flex items-center gap-2 text-red-900">
        <ShieldAlert className="h-5 w-5 shrink-0" aria-hidden="true" />
        <h3 className="text-base font-bold sm:text-lg">{heading}</h3>
      </div>

      <div className="space-y-3">
        {recovery.actions.map((action) => {
          const Icon =
            action.id === "physical_emergency"
              ? AlertTriangle
              : action.id === "end_ongoing_call"
                ? PhoneOff
                : action.id === "credential_security"
                  ? KeyRound
                  : ShieldAlert;

          const borderClass =
            action.urgency === "critical"
              ? "border-red-300 bg-white"
              : "border-amber-300 bg-white";

          return (
            <div
              key={action.id}
              className={`rounded-xl border p-4 shadow-xs ${borderClass}`}
            >
              <div className="flex items-center gap-2">
                <Icon
                  className={`h-5 w-5 shrink-0 ${
                    action.urgency === "critical"
                      ? "text-red-700"
                      : "text-amber-700"
                  }`}
                  aria-hidden="true"
                />
                <h4 className="text-sm font-bold text-slate-900 sm:text-base">
                  {action.title}
                </h4>
              </div>
              <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-sm text-slate-800">
                {action.steps.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      {recovery.moneySent && (
        <div className="flex flex-wrap items-center gap-3 pt-1 text-sm">
          <a
            href="tel:1930"
            className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3.5 py-2 font-semibold text-white hover:bg-red-800"
          >
            Call 1930 (Financial Fraud Reporting)
          </a>
          <a
            href="https://cybercrime.gov.in"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-semibold text-slate-900 hover:bg-slate-50"
          >
            <span>Report at cybercrime.gov.in</span>
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      )}

      {recovery.physicalThreat && (
        <div className="pt-1 text-sm">
          <a
            href="tel:112"
            className="inline-flex items-center gap-1.5 rounded-lg bg-red-800 px-4 py-2 font-bold text-white hover:bg-red-900"
          >
            Call 112 (Emergency Services)
          </a>
        </div>
      )}
    </section>
  );
}
