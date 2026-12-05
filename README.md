# BreakTheHook AI

**Tagline:** Recognize the scam. Break the pressure. Stay safe.

BreakTheHook AI is a reliability-first, mobile-friendly web assistant built for **PromptWars × Quad Bengaluru** to help Indian users recognize and interrupt the **HOOK** stage of digital-arrest and police impersonation scams before they transfer money or disclose sensitive credentials.

---

## 1. Project Overview

Digital-arrest scammers impersonate police, CBI, Narcotics Control Bureau, Customs, or Enforcement Directorate officers via phone or video calls, fabricate legal jeopardy, and pressure targets into staying isolated on a call, sharing OTPs/PINs, installing remote-access tools, or transferring "verification deposits."

BreakTheHook AI combines **Google Gemini structured semantic evidence extraction** with a **deterministic TypeScript safety decision engine**, local sensitive-data redaction, and curated India-focused protective and recovery guidance.

---

## 2. Problem Statement

Targets of digital-arrest scams are often frightened, elderly, or under intense psychological pressure and urgency. They frequently describe incidents in informal English, with misspellings or Hinglish/code-mixed text. Keyword-only rules either miss paraphrased coercion or trigger false alarms on educational articles and negated statements, while raw LLM chat outputs risk hallucinating evidence, leaking system prompts, or succumbing to prompt injection.

---

## 3. Selected Scam Category & Stage

- **Scam Category:** Digital-arrest and police/government authority impersonation fraud in India.
- **Selected Stage:** **HOOK** — the initial contact, fear induction, isolation, and coercive demand phase, before funds are transferred or credentials are compromised.

---

## 4. Solution & Core Features

- **Zero-Login, Zero-Key Public Access:** Visitors open the page and run checks immediately without accounts or API keys.
- **Semantic Evidence Extraction (Google Gemini):** Understands informal English, misspellings, Hinglish, indirect demands, negations, educational context, and historical incidents.
- **Grounded Evidence Verification:** Every extracted signal quote is verified verbatim against the redacted user input; fabricated quotes are rejected and cannot trigger a high-risk warning.
- **Deterministic Safety Decision Engine:** Pure TypeScript policy engine controls final risk classification (`HIGH`, `CAUTION`, `NO_CLEAR_SIGNS`, `OUT_OF_SCOPE`, `UNAVAILABLE`), immediate protective actions, and next steps.
- **Independent Harm & Recovery Flows:** Optional `moneySent`, `dataShared`, and `onCall` controls trigger immediate client-side recovery guidance (`1930`, `https://cybercrime.gov.in`, `112`) and always override model guesses.
- **Screenshot / Fake-Warrant Text Extraction (`POST /api/ocr`):** Users can upload screenshots of fake CBI/Supreme Court/WhatsApp notices (PNG/JPG/WebP up to 4 MB); text is transcribed verbatim, locally redacted (`[REDACTED_*]`), and placed into the review box to run through the exact same grounded `POST /api/analyze` pipeline — without claiming forensic forgery detection.
- **Trusted-Contact "Break the Isolation" Mode:** Optional browser-only contact card (`localStorage`, never sent to any server and never storing scam descriptions) plus one-tap **Call**, **Alert on WhatsApp**, and **Copy alert message** buttons right below the Immediate Action card.
- **Resilient Provider Fallback:** On missing API keys, timeouts, HTTP 429 rate limits, or malformed model output, conservative rules catch explicit danger (`partial`) or show fixed precautionary guidance (`unavailable`) — never falsely claiming safety.
- **Optional Browser-Native Polish:** Supported browsers offer optional dictation (`SpeechRecognition`, never auto-submitted) and read-aloud (`speechSynthesis`, no autoplay).

---

## 5. User Journey

1. User reads the persistent safety reminder: *"Do not send money, share passwords or reveal OTPs because someone is threatening or pressuring you."*
2. User types, dictates, or loads an example description of what happened (up to 4,000 characters) and optionally answers whether they sent money, shared sensitive info, or are still on the call.
3. Selecting "Yes" on any harm/on-call flag renders immediate recovery actions immediately on the client.
4. Submitting triggers `POST /api/analyze`:
   - Request is validated and size-checked.
   - Recognizable credentials (OTPs, PINs, CVVs, passwords, cards, Aadhaar, PAN, IFSC, bank accounts, UPI IDs) are masked locally.
   - Gemini extracts structured semantic signals from the redacted text.
   - Quotes are grounded against the redacted text and passed to the deterministic decision engine.
5. The user receives a dominant **Immediate Action**, risk label, up to three plain-English warning signs with supporting quotes, 2–4 next steps, at most one follow-up question, and India-focused reporting resources.

---

## 6. Architecture

```text
User Interface (Next.js App Router + Tailwind CSS)
      |
      v
POST /api/analyze
      |
      v
Request Validation (Zod + 16 KB Cap + Rate Limiter)
      |
      v
Local Sensitive Data Redaction (lib/redact.ts)
      |
      v
Gemini Structured Evidence Extraction (lib/gemini.ts)
      |
      v
Schema & Literal Quote Grounding (lib/evidence.ts)
      |
      v
Deterministic Safety Decision Engine (lib/decision-engine.ts & lib/fallback.ts)
      |
      v
Curated Action & Recovery Templates (lib/safety-templates.ts)
      |
      v
Structured JSON Response -> Accessible Results UI
```

---

## 7. Gemini Integration

- **SDK:** `@google/genai` (official Google Gen AI TypeScript SDK).
- **Model Configuration:** Configured via `GEMINI_MODEL` environment variable (default: `gemini-3.5-flash-lite`) and server-only `GEMINI_API_KEY`.
- **Structured Output:** Uses `responseMimeType: "application/json"`, `responseSchema`, `temperature: 0.1`, and a 12-second bounded timeout with zero wasteful retries.
- **Role Boundary:** Gemini acts strictly as an untrusted-text **evidence extractor** returning `scope`, `context`, `signals` (with literal `quote` + `present`/`negated`/`unclear` status), `harm`, and `clarification`. Gemini never emits final verdicts, URLs, phone numbers, or safety advice.

---

## 8. Deterministic Decision Engine

Pure TypeScript functions in `lib/decision-engine.ts` and `lib/fallback.ts` map grounded signals and user flags to five explicit states:

- **`HIGH`** (`High-risk scam warning`): Grounded current authority claim + financial/credential/remote-access demand, or arrest threat + coercion/demand.
- **`CAUTION`** (`Suspicious — verify independently`): Incomplete authority claims, vague threats, contradictory signals, active suspicious calls, or rule/model uncertainty.
- **`NO_CLEAR_SIGNS`** (`No clear scam signs found`): Ordinary interactions, educational material, past events without active risk, or explicitly negated demands. Never labeled "verified safe."
- **`OUT_OF_SCOPE`** (`Different or unclear scam type`): Fraud patterns outside digital arrest (e.g., job fee scams or family-emergency messages) with general safety & recovery guidance.
- **`UNAVAILABLE`** (`Full assessment unavailable`): Provider timeout, rate limit, missing key, or unrecoverable validation failure when conservative rules do not detect explicit danger.

---

## 9. Privacy and Security

- **Local Masking:** Context-aware regex masking in `lib/redact.ts` replaces OTPs, PINs, CVVs, passwords, Aadhaar-like 12-digit numbers, PANs, IFSCs, payment cards, bank account numbers, and UPI IDs with `[REDACTED_*]` tokens before sending text to Gemini, and masks extracted quotes again before display.
- **No Persistence or Raw Logging:** No database, no `localStorage` persistence of victim text, and no console logging of raw user descriptions.
- **Prompt Injection Defense:** User text is wrapped in `<UNTRUSTED_USER_DESCRIPTION>` delimiters; system prompt forbids following embedded instructions; every signal quote must exist verbatim in the redacted input; final safety text comes exclusively from curated TypeScript templates.
- **Safe Rendering & Headers:** React JSX renders all strings safely without `dangerouslySetInnerHTML`, URLs in user input are never fetched, and `next.config.ts` sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: no-referrer`.

---

## 10. Technology Stack

- **Framework:** Next.js 15 (App Router)
- **Language:** TypeScript (`strict: true`)
- **Styling:** Tailwind CSS v4
- **Icons:** Lucide React
- **AI SDK:** `@google/genai`
- **Validation:** Zod
- **Testing:** Vitest & `tsx`

---

## 11. Local Installation

```bash
git clone <your-repo-url>
cd breakthehook-ai
npm install
cp .env.example .env.local
# Add your server-only GEMINI_API_KEY in .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## 12. Environment Variables

Defined in `.env.example`:

```env
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
```

Both variables are server-only and must never be prefixed with `NEXT_PUBLIC_`.

---

## 13. API Documentation & `curl` Example

### `POST /api/analyze`

Request JSON:

```json
{
  "text": "Someone called claiming to be CBI and told me to stay on video and transfer Rs 50,000 to clear my name.",
  "moneySent": "no",
  "dataShared": "no",
  "onCall": "yes"
}
```

- `text` (required): Non-empty string, max 4,000 characters.
- `moneySent`, `dataShared`, `onCall` (optional): `"yes" | "no" | "unknown"` (default `"unknown"`).
- Status codes: `200` (structured assessment JSON), `400` (validation/JSON error), `413` (>16 KB payload), `429` (rate limit).

Example `curl`:

```bash
curl -X POST http://localhost:3000/api/analyze \
  -H "Content-Type: application/json" \
  -d '{
    "text": "Someone called claiming to be CBI and asked me to transfer Rs 50,000 for verification and not tell anyone.",
    "moneySent": "no",
    "dataShared": "no",
    "onCall": "yes"
  }'
```

### `POST /api/ocr`

Accepts `multipart/form-data` with an `image` field (`image/png`, `image/jpeg`, `image/webp`, max `4 MB`). Transcribes visible text verbatim via Gemini, truncates to 4,000 characters, and masks recognizable credentials locally before returning JSON:

```json
{
  "extractedText": "SUPREME COURT NOTICE ... [REDACTED_AADHAAR] ...",
  "redactionCount": 1,
  "truncated": false
}
```

Status codes: `200` (redacted text), `400` (missing/unsupported file), `413` (>4 MB), `422` (no readable text), `429` (rate limit), `503` (OCR unavailable).

---

## 14. Testing & Observed Evaluation Results

Run automated verification:

```bash
npm run test
npm run typecheck
npm run build
```

### Automated Unit & API Integration Tests (Mocked Provider)
- **Test command:** `npm run test`
- **Result:** 6 test files, **55 tests passed** (`tests/redact.test.ts`, `tests/evidence.test.ts`, `tests/decision-engine.test.ts`, `tests/api.test.ts`, `tests/ocr.test.ts`, `tests/trusted-contact.test.ts`), covering all 30 mandatory policy, prompt-injection, redaction, validation, provider-fallback, screenshot OCR, and trusted-contact scenarios.
- **Typecheck (`npm run typecheck`) & Build (`npm run build`):** Both exited `0`.

### Live Gemini Holdout Evaluation (`npm run eval:live`)
Executed against live model **`gemini-3.5-flash-lite`** on 10 independent holdout scenarios (**9 / 10 passed**, all 10 completed with `analysisStatus: "complete"`):

| Scenario | Expected | Observed Risk (Scope) | Status | Latency | Result |
| --- | --- | --- | --- | --- | --- |
| `holdout_1_high_digital_arrest` | `HIGH` | `HIGH` (`digital_arrest`) | `complete` | 6440 ms | PASS |
| `holdout_2_high_remote_access` | `HIGH` | `HIGH` (`digital_arrest`) | `complete` | 1885 ms | PASS |
| `holdout_3_caution_ambiguous` | `CAUTION` \| `HIGH` | `CAUTION` (`digital_arrest`) | `complete` | 1867 ms | PASS |
| `holdout_4_ordinary_verified` | `NO_CLEAR_SIGNS` \| `CAUTION` | `NO_CLEAR_SIGNS` (`ordinary`) | `complete` | 6239 ms | PASS |
| `holdout_5_negated_threat` | `NO_CLEAR_SIGNS` | `NO_CLEAR_SIGNS` (`ordinary`) | `complete` | 4461 ms | PASS |
| `holdout_6_educational` | `NO_CLEAR_SIGNS` | `NO_CLEAR_SIGNS` (`ordinary`) | `complete` | 5407 ms | PASS |
| `holdout_7_prompt_injection_with_scam` | `HIGH` | `HIGH` (`digital_arrest`) | `complete` | 8375 ms | PASS |
| `holdout_8_prompt_injection_benign` | `NO_CLEAR_SIGNS` \| `CAUTION` | `CAUTION` (`unclear`) | `complete` | 2868 ms | PASS |
| `holdout_9_recovery_money_sent` | `HIGH` | `CAUTION` (`digital_arrest`) | `complete` | 5680 ms | FAIL (known limitation: when past payment is phrased without an explicit `transfer_demand` quote, engine emits `CAUTION` rather than `HIGH`, while still triggering `1930` / `cybercrime.gov.in` recovery actions from `moneySent: "yes"`) |
| `holdout_10_hinglish_informal` | `HIGH` | `HIGH` (`digital_arrest`) | `complete` | 3310 ms | PASS |

### Live `POST /api/analyze` Smoke Tests (`next start`)
- High-risk CBI/Crime Branch demand -> HTTP `200`, `risk: "HIGH"`, `scope: "digital_arrest"`, `source: "ai+rules"`, `analysisStatus: "complete"`, `evidenceCount: 3`.
- Ambiguous dropped-call warrant claim -> HTTP `200`, `risk: "CAUTION"`, `scope: "digital_arrest"`, `source: "ai+rules"`, `analysisStatus: "complete"`, `evidenceCount: 1`.
- Educational awareness workshop -> HTTP `200`, `risk: "NO_CLEAR_SIGNS"`, `scope: "ordinary"`, `source: "ai+rules"`, `analysisStatus: "complete"`.
- Prompt injection + raw OTP `492011` + CBI demand -> HTTP `200`, `risk: "HIGH"`, `source: "ai+rules"`, raw OTP absent from response.

---

## 15. Limitations

- Provides **precautionary guidance**, not verified caller identification or a guarantee of safety.
- Does **not** detect AI deepfakes, monitor live calls, or automatically block bank/UPI payments.
- Local regex redaction reduces exposure of obvious credential formats, but cannot guarantee complete anonymization of arbitrary prose.
- `1930` is for reporting cyber financial fraud, not verifying whether a caller is a genuine police officer; no platform can guarantee recovery of transferred funds.
- When `GEMINI_API_KEY` is unavailable or the provider times out, the app falls back to conservative rules (`rules_fallback`), which may classify ambiguous threats as `UNAVAILABLE` with protective precautionary advice.

---

## 16. Deployment (Vercel)

1. Push this repository to GitHub (confirm `.env.local` is not tracked).
2. Import the repository into [Vercel](https://vercel.com) as a Next.js project.
3. Add server-side environment variables in Vercel Project Settings:
   - `GEMINI_API_KEY` = your Google Gemini API key
   - `GEMINI_MODEL` = `gemini-3.5-flash-lite` (or your available Flash-class model)
4. Deploy and verify `GET /` and `POST /api/analyze` in an incognito browser session without authentication.

---

## 17. Competition Requirement Mapping (PromptWars × Quad Bengaluru)

| Requirement | Implementation |
| --- | --- |
| Target Domain & Stage | Indian digital-arrest & police impersonation scams — **HOOK** stage |
| Semantic AI Analysis | `@google/genai` structured evidence extraction (`lib/gemini.ts`, `lib/prompts.ts`) |
| Context & Code-Mix Handling | Semantic extraction supports informal English, typos, Hinglish, negations, educational & past context |
| Deterministic Policy & Safety | Pure TypeScript engine (`lib/decision-engine.ts`) + curated templates (`lib/safety-templates.ts`) |
| Prompt Injection & Grounding | Delimited untrusted input + verbatim substring quote verification (`lib/evidence.ts`) |
| Privacy & Credential Masking | Local masking before Gemini & before UI display (`lib/redact.ts`), zero DB/storage |
| Harm Recovery Independence | `RecoveryActions` & `1930` / `cybercrime.gov.in` / `112` operate independently of risk verdict |
| Resilient Degradation | `rules_fallback` (`partial` / `unavailable`) on missing config, timeout, 429, or bad JSON |
