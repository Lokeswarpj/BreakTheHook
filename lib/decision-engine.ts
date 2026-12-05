import {
  detectConservativeRuleDanger,
  detectSuspiciousCueWithoutFullContext,
  evaluateFallback,
  resolveUserRecoveryFlags,
} from "./fallback";
import {
  FOLLOW_UP_QUESTIONS,
  IMMEDIATE_ACTIONS,
  SUMMARIES,
  buildRecoveryGuidance,
  getNextSteps,
} from "./safety-templates";
import type {
  AnalyzeResponse,
  ClarificationType,
  RiskLevel,
  ScamScope,
  SignalType,
  UserFlags,
  ValidatedEvidence,
} from "./types";

export interface DecisionEngineInput {
  validatedEvidence: ValidatedEvidence;
  redactedText: string;
  userFlags: UserFlags;
}

const MAX_REASONS = 3;
const MAX_EVIDENCE = 3;

function hasSignal(
  signals: { type: SignalType }[],
  type: SignalType
): boolean {
  return signals.some((s) => s.type === type);
}

function selectFollowUpQuestion(
  risk: RiskLevel,
  clarification: ClarificationType,
  flags: { moneySent: boolean; dataShared: boolean },
  hasAuthority: boolean
): string | null {
  if (risk !== "CAUTION" && risk !== "OUT_OF_SCOPE") {
    return null;
  }

  if (clarification !== "none") {
    return FOLLOW_UP_QUESTIONS[clarification];
  }

  if (!hasAuthority && risk === "CAUTION") {
    return FOLLOW_UP_QUESTIONS.who_called;
  }

  if (!flags.moneySent && !flags.dataShared && risk === "CAUTION") {
    return FOLLOW_UP_QUESTIONS.what_requested;
  }

  return null;
}

/**
 * Pure deterministic safety decision engine.
 * Converts validated, grounded Gemini evidence + user flags into a final
 * risk verdict, curated action template, and independent recovery guidance.
 */
export function evaluateDecision({
  validatedEvidence,
  redactedText,
  userFlags,
}: DecisionEngineInput): AnalyzeResponse {
  // If the AI claimed positive scam signals but zero quotes actually appeared in
  // the user's input, treat evidence as unreliable and run conservative fallback.
  if (validatedEvidence.allPresentSignalsFabricated) {
    return evaluateFallback(redactedText, userFlags, "fabricated_evidence");
  }

  const flags = resolveUserRecoveryFlags(
    redactedText,
    userFlags,
    validatedEvidence.harm
  );
  const recovery = buildRecoveryGuidance(flags);

  const present = validatedEvidence.presentSignals;
  const negated = validatedEvidence.negatedSignals;

  const hasAuthority = hasSignal(present, "authority_claim");
  const hasArrest = hasSignal(present, "arrest_threat");
  const hasUrgency = hasSignal(present, "urgent_deadline");
  const hasSecrecy = hasSignal(present, "secrecy_isolation");
  const hasStayOnCall = hasSignal(present, "stay_on_call");
  const hasTransfer = hasSignal(present, "transfer_demand");
  const hasSensitiveData = hasSignal(present, "sensitive_data_demand");
  const hasRemoteAccess = hasSignal(present, "remote_access_demand");
  const hasDiscouragedVerify = hasSignal(
    present,
    "independent_verification_discouraged"
  );
  const hasOfficialChannel = hasSignal(
    present,
    "official_channel_verification"
  );

  const hasAnyDemand = hasTransfer || hasSensitiveData || hasRemoteAccess;
  const hasCoercion =
    hasUrgency || hasSecrecy || hasStayOnCall || hasDiscouragedVerify;

  const conservativeRule = detectConservativeRuleDanger(redactedText);
  const suspiciousCue = detectSuspiciousCueWithoutFullContext(redactedText);

  // Check contradictions: e.g. arrest or demand marked both present and negated
  const hasContradiction = present.some((p) =>
    negated.some((n) => n.type === p.type)
  );

  // 1. Educational or purely past-tense non-active context gate
  if (validatedEvidence.context === "educational") {
    const immediateAction = flags.physicalThreat
      ? IMMEDIATE_ACTIONS.physicalThreat
      : IMMEDIATE_ACTIONS.noClearSigns;
    return {
      risk: "NO_CLEAR_SIGNS",
      scope: "ordinary",
      reasonCodes: ["educational_or_past_context"],
      evidence: [],
      summary: SUMMARIES.NO_CLEAR_SIGNS,
      immediateAction,
      nextSteps: getNextSteps("NO_CLEAR_SIGNS", "ordinary", flags.onCall),
      followUpQuestion: null,
      source: "ai+rules",
      analysisStatus: "complete",
      recovery,
    };
  }

  const isDigitalArrestHigh =
    (hasAuthority && hasAnyDemand) ||
    (hasArrest && (hasAnyDemand || hasCoercion));

  const isCredibleUnclearScopeHigh =
    hasAnyDemand && (hasCoercion || hasArrest || hasAuthority);

  // Past-tense reported incident with no active ongoing call, no reported harm,
  // and no conservative current-danger rule match.
  if (
    validatedEvidence.context === "reported_past" &&
    !flags.onCall &&
    !flags.moneySent &&
    !flags.dataShared &&
    !conservativeRule.isHighRisk
  ) {
    const scope: ScamScope =
      validatedEvidence.scope === "ordinary"
        ? "ordinary"
        : validatedEvidence.scope;
    const immediateAction = flags.physicalThreat
      ? IMMEDIATE_ACTIONS.physicalThreat
      : IMMEDIATE_ACTIONS.noClearSigns;
    return {
      risk: "NO_CLEAR_SIGNS",
      scope,
      reasonCodes: ["educational_or_past_context"],
      evidence: present.slice(0, MAX_EVIDENCE),
      summary:
        "This appears to describe a past or third-party incident rather than an active interaction. If someone is still contacting you or money/data was affected, use the guidance below.",
      immediateAction,
      nextSteps: getNextSteps("NO_CLEAR_SIGNS", scope, flags.onCall),
      followUpQuestion: null,
      source: "ai+rules",
      analysisStatus: "complete",
      recovery,
    };
  }

  // 2. HIGH risk classification
  if (
    isDigitalArrestHigh ||
    isCredibleUnclearScopeHigh ||
    conservativeRule.isHighRisk
  ) {
    let resolvedScope: ScamScope = validatedEvidence.scope;
    if (hasAuthority || hasArrest || conservativeRule.isHighRisk) {
      resolvedScope = "digital_arrest";
    } else if (resolvedScope === "ordinary") {
      resolvedScope = "unclear";
    }

    const combinedEvidence =
      present.length > 0 ? present : conservativeRule.evidence;

    const reasonCodes: string[] = [];
    if (flags.physicalThreat) reasonCodes.push("physical_safety_concern");
    for (const item of combinedEvidence) {
      if (!reasonCodes.includes(item.type)) {
        reasonCodes.push(item.type);
      }
    }
    if (reasonCodes.length === 0) {
      reasonCodes.push("rule_based_high_risk");
    }

    let immediateAction = IMMEDIATE_ACTIONS.highDigitalArrest;
    if (flags.physicalThreat) {
      immediateAction = IMMEDIATE_ACTIONS.physicalThreat;
    } else if (resolvedScope === "digital_arrest") {
      immediateAction = flags.onCall
        ? IMMEDIATE_ACTIONS.highDigitalArrestOnCall
        : IMMEDIATE_ACTIONS.highDigitalArrest;
    } else {
      immediateAction = flags.onCall
        ? IMMEDIATE_ACTIONS.highOtherScamOnCall
        : IMMEDIATE_ACTIONS.highOtherScam;
    }

    return {
      risk: "HIGH",
      scope: resolvedScope,
      reasonCodes: reasonCodes.slice(0, MAX_REASONS),
      evidence: combinedEvidence.slice(0, MAX_EVIDENCE),
      summary: SUMMARIES.HIGH,
      immediateAction,
      nextSteps: getNextSteps("HIGH", resolvedScope, flags.onCall),
      followUpQuestion: null,
      source: "ai+rules",
      analysisStatus: "complete",
      recovery,
    };
  }

  // 3. OUT_OF_SCOPE (other scam category without digital-arrest authority/arrest evidence)
  if (
    validatedEvidence.scope === "other_scam" &&
    !hasAuthority &&
    !hasArrest
  ) {
    const reasonCodes: string[] = [];
    if (flags.physicalThreat) reasonCodes.push("physical_safety_concern");
    for (const item of present) {
      if (!reasonCodes.includes(item.type)) {
        reasonCodes.push(item.type);
      }
    }
    if (reasonCodes.length === 0) {
      reasonCodes.push("other_scam_pattern");
    }

    const immediateAction = flags.physicalThreat
      ? IMMEDIATE_ACTIONS.physicalThreat
      : flags.onCall
        ? IMMEDIATE_ACTIONS.highOtherScamOnCall
        : IMMEDIATE_ACTIONS.outOfScope;

    return {
      risk: "OUT_OF_SCOPE",
      scope: "other_scam",
      reasonCodes: reasonCodes.slice(0, MAX_REASONS),
      evidence: present.slice(0, MAX_EVIDENCE),
      summary: SUMMARIES.OUT_OF_SCOPE,
      immediateAction,
      nextSteps: getNextSteps("OUT_OF_SCOPE", "other_scam", flags.onCall),
      followUpQuestion: selectFollowUpQuestion(
        "OUT_OF_SCOPE",
        validatedEvidence.clarification,
        flags,
        hasAuthority
      ),
      source: "ai+rules",
      analysisStatus: "complete",
      recovery,
    };
  }

  // 4. CAUTION (incomplete, ambiguous, contradictory, active call, or rule disagreement)
  const hasCautionSignals =
    hasAuthority ||
    hasArrest ||
    hasCoercion ||
    hasAnyDemand ||
    hasContradiction ||
    suspiciousCue ||
    validatedEvidence.scope === "unclear" ||
    (flags.onCall && validatedEvidence.scope !== "ordinary") ||
    flags.physicalThreat;

  // Exception: Verified official channel with authority claim and ZERO threats/demands/coercion/contradictions
  const isVerifiedOfficialVisitOnly =
    hasOfficialChannel &&
    !hasArrest &&
    !hasAnyDemand &&
    !hasCoercion &&
    !hasContradiction &&
    !flags.physicalThreat &&
    validatedEvidence.scope === "ordinary";

  if (hasCautionSignals && !isVerifiedOfficialVisitOnly) {
    const resolvedScope: ScamScope =
      hasAuthority || hasArrest
        ? "digital_arrest"
        : validatedEvidence.scope === "ordinary"
          ? "unclear"
          : validatedEvidence.scope;

    const reasonCodes: string[] = [];
    if (flags.physicalThreat) reasonCodes.push("physical_safety_concern");
    if (flags.onCall) reasonCodes.push("active_suspicious_call");
    if (hasContradiction) reasonCodes.push("contradictory_signals");
    for (const item of present) {
      if (!reasonCodes.includes(item.type)) {
        reasonCodes.push(item.type);
      }
    }
    if (suspiciousCue && reasonCodes.length === 0) {
      reasonCodes.push("model_rules_disagreement");
    }
    if (reasonCodes.length === 0) {
      reasonCodes.push("incomplete_authority_claim");
    }

    const immediateAction = flags.physicalThreat
      ? IMMEDIATE_ACTIONS.physicalThreat
      : flags.onCall
        ? IMMEDIATE_ACTIONS.cautionOnCall
        : IMMEDIATE_ACTIONS.caution;

    return {
      risk: "CAUTION",
      scope: resolvedScope,
      reasonCodes: reasonCodes.slice(0, MAX_REASONS),
      evidence: present.slice(0, MAX_EVIDENCE),
      summary: SUMMARIES.CAUTION,
      immediateAction,
      nextSteps: getNextSteps("CAUTION", resolvedScope, flags.onCall),
      followUpQuestion: selectFollowUpQuestion(
        "CAUTION",
        validatedEvidence.clarification,
        flags,
        hasAuthority
      ),
      source: "ai+rules",
      analysisStatus: "complete",
      recovery,
    };
  }

  // 5. NO_CLEAR_SIGNS (ordinary, negated demands, verified official channels without coercion)
  const reasonCodes: string[] = [];
  if (negated.length > 0) {
    reasonCodes.push("negated_threat_or_demand");
  }
  if (hasOfficialChannel) {
    reasonCodes.push("official_channel_verification");
  }
  if (reasonCodes.length === 0) {
    reasonCodes.push("no_active_coercion_detected");
  }

  const immediateAction = flags.physicalThreat
    ? IMMEDIATE_ACTIONS.physicalThreat
    : IMMEDIATE_ACTIONS.noClearSigns;

  return {
    risk: "NO_CLEAR_SIGNS",
    scope: validatedEvidence.scope === "other_scam" ? "other_scam" : "ordinary",
    reasonCodes: reasonCodes.slice(0, MAX_REASONS),
    evidence: present.slice(0, MAX_EVIDENCE),
    summary: SUMMARIES.NO_CLEAR_SIGNS,
    immediateAction,
    nextSteps: getNextSteps("NO_CLEAR_SIGNS", "ordinary", flags.onCall),
    followUpQuestion: null,
    source: "ai+rules",
    analysisStatus: "complete",
    recovery,
  };
}
