"use client";

import { useEffect, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  Check,
  Copy,
  HelpCircle,
  Info,
  MessageSquareShare,
  PhoneCall,
  ShieldAlert,
  Square,
  Users,
  Volume2,
  X,
} from "lucide-react";
import {
  RISK_METADATA,
  SCOPE_LABELS,
  getReasonLabel,
} from "@/lib/safety-templates";
import {
  buildFamilyAlertMessage,
  buildTelHref,
  buildWhatsAppAlertUrl,
  type TrustedContact,
} from "@/lib/trusted-contact";
import type { AnalyzeResponse } from "@/lib/types";
import { RecoveryActions } from "./RecoveryActions";

interface ResultCardProps {
  result: AnalyzeResponse;
  onClearView: () => void;
  resultRef: React.RefObject<HTMLElement | null>;
  trustedContact?: TrustedContact | null;
}

export function ResultCard({
  result,
  onClearView,
  resultRef,
  trustedContact = null,
}: ResultCardProps) {
  const [speechSupported, setSpeechSupported] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [copiedAlert, setCopiedAlert] = useState(false);

  useEffect(() => {
    setSpeechSupported(
      typeof window !== "undefined" &&
        "speechSynthesis" in window &&
        typeof window.SpeechSynthesisUtterance !== "undefined"
    );
    setCopiedAlert(false);
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [result]);

  const meta = RISK_METADATA[result.risk];

  const badgeStyle =
    meta.tone === "danger"
      ? "border-red-300 bg-red-100 text-red-950"
      : meta.tone === "warning"
        ? "border-amber-300 bg-amber-100 text-amber-950"
        : meta.tone === "info"
          ? "border-blue-300 bg-blue-100 text-blue-950"
          : "border-slate-300 bg-slate-100 text-slate-900";

  const cardBorder =
    meta.tone === "danger"
      ? "border-red-300"
      : meta.tone === "warning"
        ? "border-amber-300"
        : "border-slate-300";

  const immediateBoxStyle =
    meta.tone === "danger"
      ? "border-red-400 bg-red-600 text-white"
      : meta.tone === "warning"
        ? "border-amber-400 bg-amber-50 text-amber-950"
        : "border-blue-300 bg-blue-50 text-slate-900";

  const RiskIcon =
    result.risk === "HIGH"
      ? AlertOctagon
      : result.risk === "CAUTION" || result.risk === "UNAVAILABLE"
        ? AlertTriangle
        : result.risk === "OUT_OF_SCOPE"
          ? HelpCircle
          : Info;

  const showIsolationActions =
    result.risk === "HIGH" ||
    result.risk === "CAUTION" ||
    result.risk === "OUT_OF_SCOPE" ||
    result.risk === "UNAVAILABLE" ||
    result.recovery.onCall;

  const handleToggleSpeak = () => {
    if (!speechSupported) return;
    const synth = window.speechSynthesis;
    if (isSpeaking) {
      synth.cancel();
      setIsSpeaking(false);
      return;
    }

    synth.cancel();
    const firstSteps = result.nextSteps.slice(0, 2).join(" ");
    const spokenText = `${meta.label}. ${result.immediateAction} ${firstSteps}`.trim();
    const utterance = new window.SpeechSynthesisUtterance(spokenText);
    utterance.lang = "en-IN";
    utterance.rate = 0.92;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    synth.speak(utterance);
  };

  const handleCopyAlert = async () => {
    const message = buildFamilyAlertMessage(trustedContact?.name);
    try {
      await navigator.clipboard.writeText(message);
      setCopiedAlert(true);
      setTimeout(() => setCopiedAlert(false), 3000);
    } catch {
      setCopiedAlert(false);
    }
  };

  return (
    <section
      ref={resultRef}
      tabIndex={-1}
      aria-live="polite"
      aria-label="Scam assessment result"
      className={`mt-6 rounded-2xl border-2 bg-white p-5 shadow-sm sm:p-6 ${cardBorder}`}
    >
      {/* Top status bar */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2">
          <div
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-base font-bold ${badgeStyle}`}
          >
            <RiskIcon className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{meta.label}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 sm:text-sm">
            <span className="rounded-md bg-slate-100 px-2.5 py-1 font-medium text-slate-800">
              Situation: {SCOPE_LABELS[result.scope]}
            </span>
            <span className="rounded-md bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
              {result.source === "ai+rules"
                ? "Checked with AI + safety rules"
                : "Limited check — basic safety rules"}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onClearView}
          className="no-print inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <X className="h-4 w-4" aria-hidden="true" />
          <span>Close result</span>
        </button>
      </div>

      {/* Limited assessment notice when partial or unavailable */}
      {result.analysisStatus !== "complete" && (
        <div
          role="status"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <p>
            <strong>Limited check notice:</strong>{" "}
            {result.analysisStatus === "partial"
              ? "Our full AI check could not finish, so this warning comes from our basic safety rules. Treat any demand for money, OTPs, or secrecy as dangerous."
              : "Our full AI check could not finish right now. Please follow the safe steps below and check with family or official sources."}
          </p>
        </div>
      )}

      {/* Dominant immediate action */}
      <div className={`mt-4 rounded-xl border p-4 sm:p-5 ${immediateBoxStyle}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold tracking-wider uppercase opacity-95 sm:text-sm">
            What to do right now
          </p>
          {speechSupported && (
            <button
              type="button"
              onClick={handleToggleSpeak}
              className={`no-print inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-bold ${
                meta.tone === "danger"
                  ? "bg-white/25 text-white hover:bg-white/35"
                  : "border border-slate-300 bg-white text-slate-900 hover:bg-slate-50"
              }`}
            >
              {isSpeaking ? (
                <>
                  <Square className="h-4 w-4" aria-hidden="true" />
                  <span>Stop audio</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                  <span>Listen to what to do</span>
                </>
              )}
            </button>
          )}
        </div>
        <p className="mt-2 text-lg font-extrabold leading-snug sm:text-xl">
          {result.immediateAction}
        </p>
      </div>

      {/* Break the Isolation — Trusted Contact / Family Alert */}
      {showIsolationActions && (
        <div className="no-print mt-4 rounded-xl border border-blue-200 bg-blue-50/70 p-4 sm:p-5">
          <div className="flex items-center gap-2 text-blue-950">
            <Users className="h-5 w-5 shrink-0 text-blue-700" aria-hidden="true" />
            <h3 className="text-base font-bold">
              Break the Isolation — Talk to someone you trust
            </h3>
          </div>
          <p className="mt-1 text-sm text-slate-700">
            Scammers try to keep you alone and scared. Call a family member or
            friend before sending any money.
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            {trustedContact && (
              <a
                href={buildTelHref(trustedContact.phone)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-800"
              >
                <PhoneCall className="h-4 w-4" aria-hidden="true" />
                <span>Call {trustedContact.name}</span>
              </a>
            )}

            <a
              href={buildWhatsAppAlertUrl(
                trustedContact?.phone ?? null,
                trustedContact?.name
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-800"
            >
              <MessageSquareShare className="h-4 w-4" aria-hidden="true" />
              <span>
                {trustedContact
                  ? `Alert ${trustedContact.name} on WhatsApp`
                  : "Alert family on WhatsApp"}
              </span>
            </a>

            <button
              type="button"
              onClick={() => void handleCopyAlert()}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              {copiedAlert ? (
                <>
                  <Check className="h-4 w-4 text-blue-700" aria-hidden="true" />
                  <span>Alert copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  <span>Copy alert message</span>
                </>
              )}
            </button>

            {!trustedContact && (
              <a
                href="#trusted-contact"
                className="inline-flex min-h-[44px] items-center px-1 text-sm font-semibold text-blue-800 hover:underline"
              >
                Save a family number on this device
              </a>
            )}
          </div>
        </div>
      )}

      {/* Summary */}
      <p className="mt-4 text-base leading-relaxed text-slate-800">
        {result.summary}
      </p>

      {/* Up to 3 evidence-based warning signs */}
      {result.reasonCodes.length > 0 && (
        <div className="mt-5">
          <h3 className="text-sm font-bold tracking-wide text-slate-900 uppercase">
            Why this warning is shown
          </h3>
          <ul className="mt-2 space-y-2">
            {result.reasonCodes.slice(0, 3).map((code, index) => (
              <li
                key={`${code}-${index}`}
                className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800 sm:text-base"
              >
                <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-slate-600" />
                <span>{getReasonLabel(code)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Grounded quotes */}
      {result.evidence.length > 0 && (
        <div className="mt-5">
          <h3 className="text-sm font-bold tracking-wide text-slate-900 uppercase">
            Parts of your message we flagged
          </h3>
          <div className="mt-2 space-y-2">
            {result.evidence.slice(0, 3).map((item, idx) => (
              <blockquote
                key={`${item.type}-${idx}`}
                className="rounded-xl border-l-4 border-blue-600 bg-slate-50 px-4 py-3 text-sm text-slate-800 sm:text-base"
              >
                <span className="block text-xs font-semibold text-slate-600 sm:text-sm">
                  {getReasonLabel(item.type)}
                </span>
                <span className="mt-1 block italic text-slate-900">
                  &ldquo;{item.quote}&rdquo;
                </span>
              </blockquote>
            ))}
          </div>
        </div>
      )}

      {/* Next steps */}
      {result.nextSteps.length > 0 && (
        <div className="mt-5">
          <h3 className="text-sm font-bold tracking-wide text-slate-900 uppercase">
            What to do next
          </h3>
          <ol className="mt-2 list-decimal space-y-2.5 pl-5 text-base leading-relaxed text-slate-800">
            {result.nextSteps.slice(0, 4).map((step, idx) => (
              <li key={idx}>{step}</li>
            ))}
          </ol>
        </div>
      )}

      {/* Single follow-up question */}
      {result.followUpQuestion && (
        <div className="mt-5 rounded-xl border border-blue-200 bg-blue-50/70 p-4">
          <h3 className="text-xs font-bold tracking-wide text-blue-900 uppercase sm:text-sm">
            One thing to double-check
          </h3>
          <p className="mt-1 text-base font-medium text-slate-900">
            {result.followUpQuestion}
          </p>
        </div>
      )}

      {/* Recovery actions when applicable */}
      <RecoveryActions recovery={result.recovery} />

      <p className="mt-5 border-t border-slate-200 pt-3 text-xs text-slate-600 sm:text-sm">
        BreakTheHook AI gives safety advice, not verified caller ID or a
        guarantee of safety. Closing this result clears it from the screen, but
        does not remove pages from your browser history.
      </p>
    </section>
  );
}
