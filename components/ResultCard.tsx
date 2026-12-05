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
    const utterance = new window.SpeechSynthesisUtterance(
      `${meta.label}. ${result.immediateAction}`
    );
    utterance.lang = "en-IN";
    utterance.rate = 0.95;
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
            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-bold ${badgeStyle}`}
          >
            <RiskIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{meta.label}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span className="rounded-md bg-slate-100 px-2.5 py-1 font-medium text-slate-800">
              Scope: {SCOPE_LABELS[result.scope]}
            </span>
            <span className="rounded-md bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
              {result.source === "ai+rules"
                ? "Source: Gemini semantic check + safety rules"
                : "Source: Conservative safety rules (limited assessment)"}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onClearView}
          className="no-print inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Leave analysis view</span>
        </button>
      </div>

      {/* Limited assessment notice when partial or unavailable */}
      {result.analysisStatus !== "complete" && (
        <div
          role="status"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-950"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            <strong>Limited assessment notice:</strong>{" "}
            {result.analysisStatus === "partial"
              ? "Full AI semantic extraction could not finish, so this warning comes from conservative safety rules. Treat any demand for money, OTPs, or secrecy as high risk."
              : "Full AI assessment is unavailable right now. Please follow the precautionary safety steps below and verify independently."}
          </p>
        </div>
      )}

      {/* Dominant immediate action */}
      <div className={`mt-4 rounded-xl border p-4 sm:p-5 ${immediateBoxStyle}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold tracking-wider uppercase opacity-90">
            Immediate Action
          </p>
          {speechSupported && (
            <button
              type="button"
              onClick={handleToggleSpeak}
              className={`no-print inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                meta.tone === "danger"
                  ? "bg-white/20 text-white hover:bg-white/30"
                  : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
              }`}
            >
              {isSpeaking ? (
                <>
                  <Square className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Stop audio</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Read guidance aloud</span>
                </>
              )}
            </button>
          )}
        </div>
        <p className="mt-1.5 text-base font-bold leading-snug sm:text-lg">
          {result.immediateAction}
        </p>
      </div>

      {/* Break the Isolation — Trusted Contact / Family Alert */}
      {showIsolationActions && (
        <div className="no-print mt-4 rounded-xl border border-blue-200 bg-blue-50/70 p-4">
          <div className="flex items-center gap-2 text-blue-950">
            <Users className="h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
            <h3 className="text-sm font-bold">
              Break the Isolation — Contact someone you trust
            </h3>
          </div>
          <p className="mt-1 text-xs text-slate-700">
            Scammers try to keep victims isolated. Talk to a family member or
            friend before making any payment or decision.
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            {trustedContact && (
              <a
                href={buildTelHref(trustedContact.phone)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800"
              >
                <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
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
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <MessageSquareShare className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {trustedContact
                  ? `Alert ${trustedContact.name} on WhatsApp`
                  : "Alert family on WhatsApp"}
              </span>
            </a>

            <button
              type="button"
              onClick={() => void handleCopyAlert()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              {copiedAlert ? (
                <>
                  <Check className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
                  <span>Alert copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy alert message</span>
                </>
              )}
            </button>

            {!trustedContact && (
              <a
                href="#trusted-contact"
                className="text-xs font-semibold text-blue-800 hover:underline"
              >
                Save a trusted contact on this device
              </a>
            )}
          </div>
        </div>
      )}

      {/* Summary */}
      <p className="mt-4 text-sm leading-relaxed text-slate-800 sm:text-base">
        {result.summary}
      </p>

      {/* Up to 3 evidence-based warning signs */}
      {result.reasonCodes.length > 0 && (
        <div className="mt-5">
          <h3 className="text-sm font-bold tracking-wide text-slate-900 uppercase">
            Key observations
          </h3>
          <ul className="mt-2 space-y-2">
            {result.reasonCodes.slice(0, 3).map((code, index) => (
              <li
                key={`${code}-${index}`}
                className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800"
              >
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-slate-600" />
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
            Supporting quotes from your description
          </h3>
          <div className="mt-2 space-y-2">
            {result.evidence.slice(0, 3).map((item, idx) => (
              <blockquote
                key={`${item.type}-${idx}`}
                className="rounded-xl border-l-4 border-blue-600 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800"
              >
                <span className="block text-xs font-semibold text-slate-600">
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
            Recommended next steps
          </h3>
          <ol className="mt-2 list-decimal space-y-2 pl-5 text-sm text-slate-800 sm:text-base">
            {result.nextSteps.slice(0, 4).map((step, idx) => (
              <li key={idx}>{step}</li>
            ))}
          </ol>
        </div>
      )}

      {/* Single follow-up question */}
      {result.followUpQuestion && (
        <div className="mt-5 rounded-xl border border-blue-200 bg-blue-50/70 p-4">
          <h3 className="text-xs font-bold tracking-wide text-blue-900 uppercase">
            Helpful question to double-check
          </h3>
          <p className="mt-1 text-sm font-medium text-slate-900">
            {result.followUpQuestion}
          </p>
        </div>
      )}

      {/* Recovery actions when applicable */}
      <RecoveryActions recovery={result.recovery} />

      <p className="mt-5 border-t border-slate-200 pt-3 text-xs text-slate-600">
        BreakTheHook AI provides precautionary guidance, not verified caller
        identification or a guarantee of safety. Leaving this view clears the
        result on screen, but does not remove pages from your browser history.
      </p>
    </section>
  );
}
