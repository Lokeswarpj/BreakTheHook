import {
  IMMEDIATE_ACTIONS,
  SUMMARIES,
  buildRecoveryGuidance,
  getNextSteps,
} from "./safety-templates";
import { maskTextForDisplay } from "./redact";
import type {
  AnalyzeResponse,
  GroundedEvidenceItem,
  SignalType,
  UserFlags,
} from "./types";

const EDUCATIONAL_OR_HISTORICAL_FRAMING =
  /\b(article|news|awareness|documentary|webinar|workshop|guide|example|sample|last year|last month|years ago|months ago|happened to (?:my |a )?(?:friend|uncle|colleague) (?:last|in 20\d\d)|read about|studying|researching|explaining)\b/i;

const NEGATED_DEMAND_FRAMING =
  /\b(did not ask|didn't ask|never asked|not asking|no money|no payment|without any payment|did not threaten|didn't threaten|no threat|no otp|not share|advised against paying|warned us not to pay|told us never to pay|do not pay anyone)\b/i;

const AUTHORITY_CUE =
  /\b(police|cbi|ncb|ed|enforcement directorate|crime branch|cyber cell|customs|inspector|ips|magistrate|court|rbi|trai)\b/i;

const ARREST_COERCION_CUE =
  /\b(digital arrest|under arrest|arrest warrant|non[- ]bailable|money laundering|drugs parcel|fedex|dhl|narcotics|seize your account|criminal case)\b/i;

const EXPLICIT_TRANSFER_DEMAND =
  /\b(transfer|send|deposit|pay|wire|demand(?:ed|ing)?|ask(?:ed|ing)?(?:\s+(?:me|us))?(?:\s+for)?)\b[^.!?\n]{0,60}\b(money|rupees|rs\.?|inr|₹|lakh|lakhs|crore|thousand|amount|deposit|bail|fine|verification|prove innocence|safe account|rbi account|court account)\b|\b(refundable\s+security\s+deposit|security\s+deposit|verification\s+transfer|prove\s+(?:your\s+)?innocence)\b/i;

const EXPLICIT_CREDENTIAL_DEMAND =
  /\b(share|tell|give|send|enter|provide|disclose|demand(?:ed|ing)?|ask(?:ed|ing)?(?:\s+(?:me|us))?(?:\s+for)?)\b[^.!?\n]{0,50}\b(otp|pin|upi pin|cvv|password|passcode|netbanking|card details|bank details|aadhaar)\b/i;

const EXPLICIT_REMOTE_ACCESS_DEMAND =
  /\b(install|download|open|share|demand(?:ed|ing)?|ask(?:ed|ing)?(?:\s+(?:me|us))?(?:\s+to)?)\b[^.!?\n]{0,50}\b(anydesk|teamviewer|quicksupport|screen\s*share|remote\s*access|rustdesk|ammyy)\b/i;

const SECRECY_OR_STAY_ON_CALL_CUE =
  /\b(do not tell|don't tell|not to tell|don't inform|do not inform|not to inform|not to contact|don't contact|do not contact|keep (?:this )?(?:secret|confidential)|stay on (?:the )?(?:call|video|skype|whatsapp)|don't disconnect|do not disconnect|not to disconnect|cannot leave|don't hang up|do not hang up|not to hang up|no family|nobody should know)\b/i;

const PHYSICAL_THREAT_PATTERN =
  /\b(outside my (?:house|home|door|building)|coming to (?:kill|hurt|attack|beat)|threaten(?:ing|ed) to (?:kill|harm|attack|hurt)|has a (?:knife|gun|weapon)|breaking into|right outside|waiting outside to hurt|physical harm|beat me up)\b/i;

const TEXT_MONEY_SENT_PATTERN =
  /\b(i (?:already )?(?:transferred|sent|paid|deposited)|money (?:was |has been )?(?:transferred|sent|deducted)|already paid|already transferred)\b/i;

const TEXT_DATA_SHARED_PATTERN =
  /\b(i (?:already )?(?:shared|gave|told|entered)\s+(?:my\s+)?(?:otp|pin|cvv|password|passcode|aadhaar|bank details|card details)|already shared (?:my )?(?:otp|pin|password|details))\b/i;

const SUSPICIOUS_CUE_WITHOUT_CONTEXT =
  /\b(warrant against|arrest warrant|legal action against you|your aadhaar is linked|parcel with drugs|money laundering case)\b/i;

export function detectPhysicalThreat(redactedText: string): boolean {
  if (NEGATED_DEMAND_FRAMING.test(redactedText)) {
    return false;
  }
  return PHYSICAL_THREAT_PATTERN.test(redactedText);
}

export function detectTextualHarm(redactedText: string): {
  moneySent: boolean;
  dataShared: boolean;
} {
  const negatedPayment =
    /\b(did not|didn't|never|have not|haven't)\s+(?:send|transfer|pay|deposit|share|give)\b/i.test(
      redactedText
    );
  if (negatedPayment) {
    return { moneySent: false, dataShared: false };
  }
  return {
    moneySent: TEXT_MONEY_SENT_PATTERN.test(redactedText),
    dataShared: TEXT_DATA_SHARED_PATTERN.test(redactedText),
  };
}

export function detectSuspiciousCueWithoutFullContext(
  redactedText: string
): boolean {
  if (
    EDUCATIONAL_OR_HISTORICAL_FRAMING.test(redactedText) ||
    NEGATED_DEMAND_FRAMING.test(redactedText)
  ) {
    return false;
  }
  return SUSPICIOUS_CUE_WITHOUT_CONTEXT.test(redactedText);
}

function findMatchingSnippet(
  text: string,
  pattern: RegExp
): string | null {
  const sentences = text.split(/(?<=[.!?\n])\s+/);
  for (const sentence of sentences) {
    if (pattern.test(sentence)) {
      const cleaned = sentence.replace(/\s+/g, " ").trim();
      if (cleaned.length >= 3) {
        return maskTextForDisplay(
          cleaned.length > 180 ? `${cleaned.slice(0, 177)}...` : cleaned
        );
      }
    }
  }
  const match = text.match(pattern);
  if (match && match[0]) {
    return maskTextForDisplay(match[0].trim());
  }
  return null;
}

export interface ConservativeRuleResult {
  isHighRisk: boolean;
  scope: "digital_arrest" | "other_scam" | "unclear";
  reasonCodes: SignalType[];
  evidence: GroundedEvidenceItem[];
}

/**
 * Conservative rule-based danger detector used ONLY as a safety backstop when
 * Gemini fails or returns unusable output, and as a cross-check.
 * Never classifies as HIGH from isolated keywords like "police" or "arrest" alone.
 */
export function detectConservativeRuleDanger(
  redactedText: string
): ConservativeRuleResult {
  if (
    EDUCATIONAL_OR_HISTORICAL_FRAMING.test(redactedText) ||
    NEGATED_DEMAND_FRAMING.test(redactedText)
  ) {
    return {
      isHighRisk: false,
      scope: "unclear",
      reasonCodes: [],
      evidence: [],
    };
  }

  const hasAuthority = AUTHORITY_CUE.test(redactedText);
  const hasArrestCoercion = ARREST_COERCION_CUE.test(redactedText);
  const hasTransfer = EXPLICIT_TRANSFER_DEMAND.test(redactedText);
  const hasCredential = EXPLICIT_CREDENTIAL_DEMAND.test(redactedText);
  const hasRemote = EXPLICIT_REMOTE_ACCESS_DEMAND.test(redactedText);
  const hasIsolationOrStay = SECRECY_OR_STAY_ON_CALL_CUE.test(redactedText);

  const highDigitalArrest =
    (hasAuthority && (hasTransfer || hasCredential || hasRemote)) ||
    (hasArrestCoercion &&
      (hasTransfer || hasCredential || hasRemote || hasIsolationOrStay));

  if (!highDigitalArrest) {
    return {
      isHighRisk: false,
      scope: "unclear",
      reasonCodes: [],
      evidence: [],
    };
  }

  const reasonCodes: SignalType[] = [];
  const evidence: GroundedEvidenceItem[] = [];

  const pushIfMatched = (type: SignalType, pattern: RegExp) => {
    const snippet = findMatchingSnippet(redactedText, pattern);
    if (snippet) {
      reasonCodes.push(type);
      evidence.push({ type, quote: snippet });
    }
  };

  if (hasAuthority) pushIfMatched("authority_claim", AUTHORITY_CUE);
  if (hasArrestCoercion) pushIfMatched("arrest_threat", ARREST_COERCION_CUE);
  if (hasTransfer) pushIfMatched("transfer_demand", EXPLICIT_TRANSFER_DEMAND);
  if (hasCredential)
    pushIfMatched("sensitive_data_demand", EXPLICIT_CREDENTIAL_DEMAND);
  if (hasRemote)
    pushIfMatched("remote_access_demand", EXPLICIT_REMOTE_ACCESS_DEMAND);
  if (hasIsolationOrStay)
    pushIfMatched("secrecy_isolation", SECRECY_OR_STAY_ON_CALL_CUE);

  return {
    isHighRisk: true,
    scope: "digital_arrest",
    reasonCodes: reasonCodes.slice(0, 3),
    evidence: evidence.slice(0, 3),
  };
}

export function resolveUserRecoveryFlags(
  redactedText: string,
  userFlags: UserFlags,
  modelHarm?: "none_reported" | "money_sent" | "data_shared" | "both" | "unknown"
) {
  const textHarm = detectTextualHarm(redactedText);
  const physicalThreat = detectPhysicalThreat(redactedText);

  // Explicit user flag ("yes" or "no") always takes precedence over model guesses.
  const moneySent =
    userFlags.moneySent === "yes"
      ? true
      : userFlags.moneySent === "no"
        ? false
        : modelHarm === "money_sent" ||
          modelHarm === "both" ||
          textHarm.moneySent;

  const dataShared =
    userFlags.dataShared === "yes"
      ? true
      : userFlags.dataShared === "no"
        ? false
        : modelHarm === "data_shared" ||
          modelHarm === "both" ||
          textHarm.dataShared;

  const onCall = userFlags.onCall === "yes";

  return {
    moneySent,
    dataShared,
    onCall,
    physicalThreat,
  };
}

export function evaluateFallback(
  redactedText: string,
  userFlags: UserFlags,
  _failureReason?: string
): AnalyzeResponse {
  const flags = resolveUserRecoveryFlags(redactedText, userFlags);
  const recovery = buildRecoveryGuidance(flags);
  const conservative = detectConservativeRuleDanger(redactedText);

  if (conservative.isHighRisk) {
    const immediateAction = flags.physicalThreat
      ? IMMEDIATE_ACTIONS.physicalThreat
      : flags.onCall
        ? IMMEDIATE_ACTIONS.highDigitalArrestOnCall
        : IMMEDIATE_ACTIONS.highDigitalArrest;

    const reasonCodes = [
      ...conservative.reasonCodes,
      ...(flags.physicalThreat ? ["physical_safety_concern"] : []),
    ].slice(0, 3);

    return {
      risk: "HIGH",
      scope: conservative.scope,
      reasonCodes:
        reasonCodes.length > 0 ? reasonCodes : ["rule_based_high_risk"],
      evidence: conservative.evidence.slice(0, 3),
      summary:
        "AI assessment was unavailable, but conservative safety rules detected strong digital-arrest or coercive scam indicators.",
      immediateAction,
      nextSteps: getNextSteps("HIGH", conservative.scope, flags.onCall),
      followUpQuestion: null,
      source: "rules_fallback",
      analysisStatus: "partial",
      recovery,
    };
  }

  const immediateAction = flags.physicalThreat
    ? IMMEDIATE_ACTIONS.physicalThreat
    : flags.onCall
      ? IMMEDIATE_ACTIONS.cautionOnCall
      : IMMEDIATE_ACTIONS.unavailable;

  return {
    risk: "UNAVAILABLE",
    scope: "unclear",
    reasonCodes: flags.physicalThreat
      ? ["physical_safety_concern", "provider_unavailable"]
      : ["provider_unavailable"],
    evidence: [],
    summary: SUMMARIES.UNAVAILABLE,
    immediateAction,
    nextSteps: getNextSteps("UNAVAILABLE", "unclear", flags.onCall),
    followUpQuestion: null,
    source: "rules_fallback",
    analysisStatus: "unavailable",
    recovery,
  };
}
