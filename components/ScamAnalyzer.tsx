"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Eraser,
  FileImage,
  Loader2,
  Mic,
  MicOff,
  Plus,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { MAX_INPUT_LENGTH } from "@/lib/schemas";
import { buildRecoveryGuidance } from "@/lib/safety-templates";
import {
  loadTrustedContact,
  type TrustedContact,
} from "@/lib/trusted-contact";
import type { AnalyzeResponse, TriState } from "@/lib/types";
import { RecoveryActions } from "./RecoveryActions";
import { ResultCard } from "./ResultCard";
import { TrustedContactCard } from "./TrustedContactCard";

interface ExampleScenario {
  id: string;
  label: string;
  text: string;
  moneySent?: TriState;
  dataShared?: TriState;
  onCall?: TriState;
}

interface QuickTapPhrase {
  id: string;
  label: string;
  sentence: string;
}

const MAX_CLIENT_IMAGE_BYTES = 4 * 1024 * 1024;
const ALLOWED_CLIENT_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);

const QUICK_TAP_PHRASES: QuickTapPhrase[] = [
  {
    id: "tap_police",
    label: "Claiming to be Police / CBI",
    sentence: "Someone called claiming to be from the police or CBI.",
  },
  {
    id: "tap_arrest",
    label: "Threatening arrest",
    sentence: "They said there is an arrest warrant or case against me.",
  },
  {
    id: "tap_money",
    label: "Asking for money",
    sentence: "They asked me to transfer money or pay a deposit right now.",
  },
  {
    id: "tap_otp_app",
    label: "Asking for OTP / PIN / App",
    sentence:
      "They asked for my OTP, bank PIN, or told me to install a screen-sharing app.",
  },
  {
    id: "tap_isolation",
    label: "Told me not to tell family",
    sentence:
      "They told me to stay on the video call and not tell my family.",
  },
];

const EXAMPLE_SCENARIOS: ExampleScenario[] = [
  {
    id: "fake_police_payment",
    label: "Fake police demanding payment",
    text: "Someone called saying they are from Mumbai Crime Branch. They told me an arrest warrant is issued in my name for a fake courier parcel and asked me to transfer Rs 85,000 as a refundable verification deposit right now.",
    moneySent: "no",
    dataShared: "no",
    onCall: "unknown",
  },
  {
    id: "cbi_video_arrest",
    label: "CBI video call threatening arrest",
    text: "I am on a WhatsApp video call with a man in police uniform claiming to be a CBI officer. He says I am under digital arrest and warned me not to disconnect the call or tell my family.",
    moneySent: "no",
    dataShared: "no",
    onCall: "yes",
  },
  {
    id: "remote_access",
    label: "Caller requesting remote access",
    text: "A caller claiming to be from Cyber Cell said my bank account is flagged for fraud and told me to install AnyDesk immediately and share my screen so they can verify my KYC.",
    moneySent: "no",
    dataShared: "no",
    onCall: "unknown",
  },
  {
    id: "ambiguous_police",
    label: "Suspicious but ambiguous police contact",
    text: "I received an unknown call where someone said there is a complaint against my phone number at the police station, then the call disconnected before they explained anything else.",
    moneySent: "no",
    dataShared: "no",
    onCall: "no",
  },
  {
    id: "already_paid",
    label: "Already transferred money",
    text: "A caller pretending to be an Enforcement Directorate officer scared me about a money laundering case and made me transfer Rs 40,000 via UPI an hour ago. Now they are asking for more.",
    moneySent: "yes",
    dataShared: "no",
    onCall: "no",
  },
];

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function TriStateControl({
  id,
  question,
  value,
  onChange,
  disabled,
}: {
  id: string;
  question: string;
  value: TriState;
  onChange: (next: TriState) => void;
  disabled: boolean;
}) {
  const options: { value: TriState; label: string }[] = [
    { value: "yes", label: "Yes" },
    { value: "no", label: "No" },
    { value: "unknown", label: "Unsure" },
  ];

  return (
    <fieldset className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
      <legend className="px-1 text-sm font-bold text-slate-900 sm:text-base">
        {question}
      </legend>
      <div
        className="mt-2.5 grid grid-cols-3 gap-2"
        role="radiogroup"
        aria-label={question}
      >
        {options.map((opt) => {
          const active = value === opt.value;
          const activeClass =
            opt.value === "yes" && active
              ? "border-red-600 bg-red-600 text-white"
              : active
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-300 bg-white text-slate-800 hover:bg-slate-100";

          return (
            <button
              key={`${id}-${opt.value}`}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={disabled}
              onClick={() => onChange(opt.value)}
              className={`min-h-[44px] rounded-lg border px-3 py-2 text-sm font-bold transition-colors disabled:opacity-60 ${activeClass}`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function ScamAnalyzer() {
  const [text, setText] = useState("");
  const [moneySent, setMoneySent] = useState<TriState>("unknown");
  const [dataShared, setDataShared] = useState<TriState>("unknown");
  const [onCall, setOnCall] = useState<TriState>("unknown");

  const [isLoading, setIsLoading] = useState(false);
  const [isExtractingOcr, setIsExtractingOcr] = useState(false);
  const [ocrNotice, setOcrNotice] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<AnalyzeResponse | null>(null);

  const [trustedContact, setTrustedContact] = useState<TrustedContact | null>(
    null
  );

  const [voiceSupported, setVoiceSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const resultRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setTrustedContact(loadTrustedContact());
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    setVoiceSupported(
      Boolean(win.SpeechRecognition || win.webkitSpeechRecognition)
    );
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  useEffect(() => {
    if (result && resultRef.current) {
      resultRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
      resultRef.current.focus({ preventScroll: true });
    }
  }, [result]);

  const immediateClientRecovery = useMemo(() => {
    const hasYes =
      moneySent === "yes" || dataShared === "yes" || onCall === "yes";
    if (!hasYes) return null;
    return buildRecoveryGuidance({
      moneySent: moneySent === "yes",
      dataShared: dataShared === "yes",
      onCall: onCall === "yes",
      physicalThreat: false,
    });
  }, [moneySent, dataShared, onCall]);

  const handleQuickTapPhrase = (phrase: QuickTapPhrase) => {
    setErrorMessage(null);
    setText((prev) => {
      const trimmed = prev.trim();
      if (trimmed.includes(phrase.sentence)) {
        return prev;
      }
      const next = trimmed ? `${trimmed} ${phrase.sentence}` : phrase.sentence;
      return next.slice(0, MAX_INPUT_LENGTH);
    });
  };

  const handleApplyExample = (example: ExampleScenario) => {
    setText(example.text);
    setMoneySent(example.moneySent ?? "unknown");
    setDataShared(example.dataShared ?? "unknown");
    setOnCall(example.onCall ?? "unknown");
    setErrorMessage(null);
    setOcrNotice(null);
  };

  const handleClearInput = () => {
    setText("");
    setMoneySent("unknown");
    setDataShared("unknown");
    setOnCall("unknown");
    setErrorMessage(null);
    setResult(null);
    setVoiceNotice(null);
    setOcrNotice(null);
  };

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleScreenshotSelected = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!ALLOWED_CLIENT_MIMES.has(file.type.toLowerCase())) {
      setErrorMessage(
        "Unsupported file type. Please upload a PNG, JPG, or WebP screenshot."
      );
      return;
    }

    if (file.size > MAX_CLIENT_IMAGE_BYTES) {
      setErrorMessage(
        "Screenshot is larger than 4 MB. Please upload a smaller or cropped image."
      );
      return;
    }

    setIsExtractingOcr(true);
    setErrorMessage(null);
    setOcrNotice(null);

    try {
      const formData = new FormData();
      formData.append("image", file);

      const response = await fetch("/api/ocr", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json().catch(() => null)) as {
        extractedText?: string;
        redactionCount?: number;
        truncated?: boolean;
        error?: string;
      } | null;

      if (!response.ok || !payload?.extractedText) {
        setErrorMessage(
          payload?.error ??
            "Could not read that screenshot. Please type or speak what happened below."
        );
        return;
      }

      const extracted = payload.extractedText;
      setText((prev) => {
        const prefix = prev.trim();
        const combined = prefix
          ? `${prefix}\n\n[From screenshot]: ${extracted}`
          : extracted;
        return combined.slice(0, MAX_INPUT_LENGTH);
      });

      const maskNote =
        payload.redactionCount && payload.redactionCount > 0
          ? `${payload.redactionCount} sensitive number(s) were hidden automatically. `
          : "";
      const truncNote = payload.truncated
        ? "Text was shortened to fit the 4,000-character limit. "
        : "";

      setOcrNotice(
        `${maskNote}${truncNote}We copied the words from your image into the box below. Tap "Check for scam" next. Remember: real Indian police do not send WhatsApp arrest warrants asking for money (this tool reads text only and does not verify document authenticity).`
      );
    } catch {
      setErrorMessage(
        "Connection error while reading the screenshot. Please type or speak what happened below."
      );
    } finally {
      setIsExtractingOcr(false);
    }
  };

  const handleToggleVoice = () => {
    if (typeof window === "undefined") return;
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) return;

    try {
      const recognition = new SpeechRec();
      recognition.lang = "en-IN";
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onresult = (event) => {
        let transcript = "";
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          if (event.results[i]?.isFinal) {
            transcript += event.results[i][0]?.transcript ?? "";
          }
        }
        const cleaned = transcript.trim();
        if (cleaned) {
          setText((prev) => {
            const combined = prev.trim() ? `${prev.trim()} ${cleaned}` : cleaned;
            return combined.slice(0, MAX_INPUT_LENGTH);
          });
          setVoiceNotice(
            'Voice words added below. Check them and tap "Check for scam".'
          );
        }
      };

      recognition.onerror = () => {
        setIsListening(false);
        setVoiceNotice(
          "Could not hear your voice or microphone access was blocked. You can type or tap the quick buttons instead."
        );
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      setVoiceNotice(null);
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceNotice(
        "Voice typing is not supported in this browser. Please type or tap the quick buttons instead."
      );
    }
  };

  const submitAnalysis = async () => {
    const trimmed = text.trim();
    if (!trimmed) {
      setErrorMessage(
        "Please type, speak, or tap what happened before checking."
      );
      return;
    }
    if (trimmed.length > MAX_INPUT_LENGTH) {
      setErrorMessage(
        `Please shorten your description to ${MAX_INPUT_LENGTH} characters or fewer.`
      );
      return;
    }
    if (isLoading || isExtractingOcr) return;

    setIsLoading(true);
    setErrorMessage(null);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 16_000);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          text: trimmed,
          moneySent,
          dataShared,
          onCall,
        }),
        signal: controller.signal,
      });

      const payload = await response.json().catch(() => null);

      if (!response.ok) {
        const msg =
          payload && typeof payload.error === "string"
            ? payload.error
            : "We could not check this right now. Please try again.";
        setErrorMessage(msg);
        return;
      }

      setResult(payload as AnalyzeResponse);
    } catch {
      setErrorMessage(
        "Connection problem while checking. Your words are still saved in the box — tap Retry check, or do not pay and hang up any suspicious call."
      );
    } finally {
      clearTimeout(timeoutId);
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitAnalysis();
  };

  const remainingChars = MAX_INPUT_LENGTH - text.length;
  const busy = isLoading || isExtractingOcr;

  return (
    <section
      aria-label="Scam analyzer"
      className="mx-auto max-w-4xl px-4 py-4 sm:px-6"
    >
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <form onSubmit={handleSubmit} noValidate>
          {/* Step 1 header */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold tracking-wide text-blue-800 uppercase">
                Step 1 of 3
              </p>
              <label
                htmlFor="scam-description"
                className="block text-lg font-bold text-slate-900 sm:text-xl"
              >
                Describe what happened
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                aria-label="Upload photo or screenshot of a notice"
                onChange={(e) => void handleScreenshotSelected(e)}
              />

              {voiceSupported && (
                <button
                  type="button"
                  onClick={handleToggleVoice}
                  disabled={busy}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-semibold transition-colors ${
                    isListening
                      ? "border-red-400 bg-red-600 text-white"
                      : "border-blue-300 bg-blue-50 text-blue-950 hover:bg-blue-100"
                  }`}
                >
                  {isListening ? (
                    <>
                      <MicOff className="h-4 w-4" aria-hidden="true" />
                      <span>Stop listening</span>
                    </>
                  ) : (
                    <>
                      <Mic className="h-4 w-4" aria-hidden="true" />
                      <span>Speak instead of typing</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={handleUploadClick}
                disabled={busy}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-50"
              >
                {isExtractingOcr ? (
                  <>
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Reading image...</span>
                  </>
                ) : (
                  <>
                    <FileImage className="h-4 w-4" aria-hidden="true" />
                    <span>Upload photo / screenshot</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleClearInput}
                disabled={busy && text.length === 0}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <Eraser className="h-4 w-4" aria-hidden="true" />
                <span>Clear input</span>
              </button>
            </div>
          </div>

          <textarea
            id="scam-description"
            name="scam-description"
            rows={5}
            maxLength={MAX_INPUT_LENGTH}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (errorMessage) setErrorMessage(null);
            }}
            placeholder="Someone called me claiming to be a CBI officer. They said my bank account was involved in a crime and asked me to transfer money to prove my innocence..."
            className="mt-3 w-full rounded-xl border-2 border-slate-300 bg-white p-4 text-base leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-700 sm:text-lg"
            aria-describedby="char-counter privacy-note"
          />

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 sm:text-sm">
            <span id="char-counter">
              {text.length} / {MAX_INPUT_LENGTH} characters ({remainingChars}{" "}
              left)
            </span>
            <span>Simple English, typos, or Hinglish all work fine</span>
          </div>

          {ocrNotice && (
            <div
              role="status"
              className="mt-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm leading-relaxed text-blue-950"
            >
              {ocrNotice}
            </div>
          )}

          {voiceNotice && (
            <p
              role="status"
              className="mt-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-950"
            >
              {voiceNotice}
            </p>
          )}

          {/* Quick-tap helper phrases for stressed or non-tech-savvy users */}
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-xs font-bold text-slate-800 sm:text-sm">
              Too stressed to type? Tap what they did to add it to the box:
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {QUICK_TAP_PHRASES.map((phrase) => (
                <button
                  key={phrase.id}
                  type="button"
                  disabled={busy}
                  onClick={() => handleQuickTapPhrase(phrase)}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-left text-xs font-semibold text-blue-950 transition-colors hover:border-blue-400 hover:bg-blue-50 disabled:opacity-60 sm:text-sm"
                >
                  <Plus className="h-3.5 w-3.5 shrink-0 text-blue-700" aria-hidden="true" />
                  <span>{phrase.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Example scenario buttons */}
          <div className="mt-4">
            <p className="text-xs font-semibold tracking-wide text-slate-600 uppercase">
              Need an example? Tap one to try:
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {EXAMPLE_SCENARIOS.map((example) => (
                <button
                  key={example.id}
                  type="button"
                  disabled={busy}
                  onClick={() => handleApplyExample(example)}
                  className="min-h-[40px] rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-left text-xs font-medium text-slate-800 transition-colors hover:border-blue-400 hover:bg-blue-50 disabled:opacity-60 sm:text-sm"
                >
                  {example.label}
                </button>
              ))}
            </div>
          </div>

          {/* Step 2: Optional harm & status controls */}
          <div className="mt-6">
            <p className="text-xs font-bold tracking-wide text-blue-800 uppercase">
              Step 2 of 3 (Optional)
            </p>
            <p className="mb-3 text-sm font-semibold text-slate-800">
              Quick questions — skip if you are unsure:
            </p>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <TriStateControl
                id="moneySent"
                question="Have you already sent money?"
                value={moneySent}
                onChange={setMoneySent}
                disabled={busy}
              />
              <TriStateControl
                id="dataShared"
                question="Did you share any OTP, PIN, password, or Aadhaar?"
                value={dataShared}
                onChange={setDataShared}
                disabled={busy}
              />
              <TriStateControl
                id="onCall"
                question="Are you still on the call right now?"
                value={onCall}
                onChange={setOnCall}
                disabled={busy}
              />
            </div>
          </div>

          {/* Immediate client-side recovery guidance when user selects Yes */}
          {immediateClientRecovery && !result && (
            <RecoveryActions
              recovery={immediateClientRecovery}
              heading="Immediate steps based on what you selected"
            />
          )}

          {/* Error state with Retry */}
          {errorMessage && (
            <div
              role="alert"
              className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-950"
            >
              <p className="font-medium">{errorMessage}</p>
              <button
                type="button"
                onClick={() => void submitAnalysis()}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Retry check</span>
              </button>
            </div>
          )}

          {/* Loading protective guidance */}
          {isLoading && (
            <div
              role="status"
              aria-live="polite"
              className="mt-4 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-950 sm:text-base"
            >
              <div className="flex items-center gap-2 font-bold">
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                <span>Checking warning signs safely...</span>
              </div>
              <p className="mt-1.5 text-slate-800">
                While waiting: stay calm, do not transfer money, do not share
                OTPs or PINs, and feel free to hang up any pressuring call.
              </p>
            </div>
          )}

          {/* Step 3: Primary CTA */}
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-7 py-3.5 text-lg font-bold text-white shadow-xs transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-70 sm:w-auto"
            >
              {isLoading ? (
                <>
                  <Loader2
                    className="h-5 w-5 animate-spin"
                    aria-hidden="true"
                  />
                  <span>Checking...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-6 w-6" aria-hidden="true" />
                  <span>Check for scam</span>
                </>
              )}
            </button>

            <p id="privacy-note" className="text-xs leading-relaxed text-slate-600 sm:text-sm">
              Any OTPs, PINs, cards, or Aadhaar numbers are hidden automatically
              before checking. Nothing you write is saved.
            </p>
          </div>
        </form>
      </div>

      {/* Trusted-Contact Break the Isolation setup */}
      <TrustedContactCard
        contact={trustedContact}
        onContactChange={setTrustedContact}
      />

      {result && (
        <ResultCard
          result={result}
          resultRef={resultRef}
          trustedContact={trustedContact}
          onClearView={() => setResult(null)}
        />
      )}
    </section>
  );
}
