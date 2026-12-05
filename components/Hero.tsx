import { Shield } from "lucide-react";
import { SafetyBanner } from "./SafetyBanner";

export function Hero() {
  return (
    <section className="mx-auto max-w-4xl px-4 pt-7 pb-4 sm:px-6 sm:pt-10">
      <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-semibold tracking-wide text-blue-900">
        <Shield className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
        <span>Digital-Arrest &amp; Police Impersonation Prevention (HOOK Stage)</span>
      </div>

      <h1 className="mt-3.5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl sm:leading-tight">
        Being threatened by someone claiming to be the police?
      </h1>

      <p className="mt-3 max-w-3xl text-base leading-relaxed text-slate-700 sm:text-lg">
        Describe what happened. BreakTheHook AI helps you recognize warning
        signs and take your next safe step before sending money or sharing
        personal information.
      </p>

      <SafetyBanner />
    </section>
  );
}
