import type {
  ClarificationType,
  RecoveryGuidance,
  RiskLevel,
  ScamScope,
  SignalType,
} from "./types";

export const RISK_METADATA: Record<
  RiskLevel,
  {
    label: string;
    shortBadge: string;
    tone: "danger" | "warning" | "neutral" | "info";
  }
> = {
  HIGH: {
    label: "High-risk scam warning",
    shortBadge: "HIGH RISK",
    tone: "danger",
  },
  CAUTION: {
    label: "Suspicious — verify independently",
    shortBadge: "CAUTION",
    tone: "warning",
  },
  NO_CLEAR_SIGNS: {
    label: "No clear scam signs found",
    shortBadge: "NO CLEAR SIGNS",
    tone: "neutral",
  },
  OUT_OF_SCOPE: {
    label: "Different or unclear scam type",
    shortBadge: "OUT OF SCOPE",
    tone: "info",
  },
  UNAVAILABLE: {
    label: "Full assessment unavailable",
    shortBadge: "LIMITED ASSESSMENT",
    tone: "warning",
  },
};

export const SCOPE_LABELS: Record<ScamScope, string> = {
  digital_arrest: "Digital-arrest / Police impersonation",
  other_scam: "Other suspicious interaction",
  unclear: "Unclear situation",
  ordinary: "Ordinary or informational context",
};

export const SIGNAL_REASON_LABELS: Record<SignalType, string> = {
  authority_claim: "Caller or sender claims to be police, CBI, or a government authority",
  arrest_threat: "Threatens arrest, warrant, criminal case, or digital confinement",
  urgent_deadline: "Uses artificial urgency or immediate deadlines to pressure action",
  secrecy_isolation: "Pressures you to stay silent or avoid contacting family or friends",
  stay_on_call: "Demands that you remain on a phone or video call continuously",
  transfer_demand: "Requests a money transfer, security deposit, or fee to clear charges",
  sensitive_data_demand: "Asks for OTPs, PINs, passwords, Aadhaar, or bank details",
  remote_access_demand: "Asks you to install or share screen/remote-access software",
  independent_verification_discouraged:
    "Discourages verifying claims through an official police station or trusted source",
  official_channel_verification:
    "Describes independent verification through a known official channel",
};

export const EXTRA_REASON_LABELS: Record<string, string> = {
  rule_based_high_risk:
    "Conservative safety rules detected an authority claim or arrest threat paired with a high-risk demand",
  incomplete_authority_claim:
    "Authority or legal claim lacks verifiable details or clear context",
  contradictory_signals:
    "The description contains conflicting statements about threats or demands",
  active_suspicious_call:
    "You indicated you are still on the call during a suspicious interaction",
  other_scam_pattern:
    "The interaction resembles a different scam pattern outside digital-arrest impersonation",
  educational_or_past_context:
    "The description appears to be educational, hypothetical, or about a past event without active danger",
  negated_threat_or_demand:
    "Suspicious threats or demands were explicitly negated in the description",
  no_active_coercion_detected:
    "No grounded ongoing coercion, payment demand, or credential demand was found",
  provider_unavailable:
    "Automated semantic AI assessment could not be completed right now",
  physical_safety_concern:
    "The description indicates a possible immediate physical safety threat",
  model_rules_disagreement:
    "Automated checks flagged cautious signs that merit independent verification",
};

export function getReasonLabel(code: string): string {
  if (code in SIGNAL_REASON_LABELS) {
    return SIGNAL_REASON_LABELS[code as SignalType];
  }
  return (
    EXTRA_REASON_LABELS[code] ??
    "Suspicious pattern detected — verify through independent official channels"
  );
}

export const FOLLOW_UP_QUESTIONS: Record<ClarificationType, string | null> = {
  none: null,
  who_called:
    "Did the caller claim a specific department, name, or official station, and did you contact that office independently?",
  what_requested:
    "Did they ask you to transfer money, share an OTP/PIN/password, stay on video, or install any app?",
  whether_paid:
    "Have you already sent any money or shared any banking details, OTPs, or passwords?",
};

export const IMMEDIATE_ACTIONS = {
  physicalThreat:
    "Prioritize your immediate physical safety. Move to a safe location and call 112 (Emergency Services) or local police right away.",
  highDigitalArrestOnCall:
    "End the call if you can safely do so. Do not transfer money or share sensitive information. Contact the relevant authority independently using a trusted official source.",
  highDigitalArrest:
    "Stop the interaction if it is safe to do so. Do not transfer money or share sensitive information.",
  highOtherScamOnCall:
    "End the call if you can safely do so. Do not send money, share OTPs/PINs, or grant screen access.",
  highOtherScam:
    "Stop the interaction immediately. Do not send money, share sensitive credentials, or install any remote-access app.",
  cautionOnCall:
    "End or pause the call if you feel pressured. Do not share money, OTPs, or personal details until you independently verify the claim.",
  caution:
    "Pause before acting. Do not pay or share sensitive information until you independently verify the claim through a trusted official source.",
  outOfScope:
    "Treat unexpected demands for fees, payments, or personal details with caution. Do not pay or share credentials without independent verification.",
  noClearSigns:
    "No clear scam coercion was detected in this text, but stay alert: never send money or share OTPs/passwords under pressure, and confirm official requests independently.",
  unavailable:
    "Full AI assessment is temporarily unavailable. Treat any unexpected police, CBI, or legal threat as unverified — stop the interaction, do not transfer money, and do not share OTPs, PINs, or passwords.",
};

export const SUMMARIES: Record<RiskLevel, string> = {
  HIGH: "This description shows strong warning signs of a coercion or impersonation scam where pressure is used to demand money, credentials, or isolation.",
  CAUTION:
    "Some details in this description warrant caution, or the situation lacks enough context to confirm what is happening. Verify independently before taking any action.",
  NO_CLEAR_SIGNS:
    "No clear signs of an active digital-arrest or coercive scam were detected in the provided description. This is not a guarantee that the contact is legitimate.",
  OUT_OF_SCOPE:
    "This situation appears to fall outside digital-arrest or police impersonation scams, though it may still involve another type of fraud or financial risk.",
  UNAVAILABLE:
    "The automated AI check could not complete because the analysis service was unavailable or returned unusable output. Precautionary guidance is shown below.",
};

export function getNextSteps(
  risk: RiskLevel,
  scope: ScamScope,
  onCall: boolean
): string[] {
  if (risk === "HIGH") {
    const steps = [
      "Indian police, CBI, and courts do not conduct 'digital arrests' over video calls or demand money to prove innocence.",
      "Tell a trusted family member or friend what happened so you are not isolated under pressure.",
      "Do not install AnyDesk, TeamViewer, QuickSupport, or any screen-sharing app requested by a caller.",
    ];
    if (onCall) {
      steps.unshift("Disconnect the phone or video call safely and block or mute follow-up pressure calls.");
    } else {
      steps.push("If you need to confirm a legal notice, look up your local police station number independently — never call back numbers given by the caller.");
    }
    return steps.slice(0, 4);
  }

  if (risk === "CAUTION") {
    return [
      "Do not transfer money, share OTPs/PINs, or disclose bank details while verifying the claim.",
      "Independently verify any official notice by visiting or calling your local police station through an official directory.",
      "Talk to a trusted family member or colleague before making any decision.",
    ];
  }

  if (risk === "OUT_OF_SCOPE") {
    return [
      "Do not pay upfront registration, processing, or verification fees to unfamiliar callers or messages.",
      "Never share OTPs, UPI PINs, passwords, or remote screen access with unverified contacts.",
      scope === "other_scam"
        ? "Report cyber fraud or suspicious financial demands via 1930 or https://cybercrime.gov.in if money or credentials are involved."
        : "Verify urgent requests from friends or relatives by calling them on a previously saved number.",
    ];
  }

  if (risk === "NO_CLEAR_SIGNS") {
    return [
      "Remember that real officials never ask for secret bank transfers, refundable deposits, or OTPs over phone or video.",
      "If someone later pressures you to pay, stay on video, or keep a call secret, stop immediately and verify independently.",
      "When visiting or contacting an official office, use addresses and numbers from official government directories.",
    ];
  }

  // UNAVAILABLE
  return [
    "Do not send money, pay a security deposit, or share OTPs, PINs, passwords, or Aadhaar/card details.",
    "Disconnect from any pressuring phone or video call and speak with a trusted family member.",
    "Verify any police or legal claim independently through your local police station or official government portal.",
    "If you already sent money, contact your bank and report immediately via 1930 or https://cybercrime.gov.in.",
  ];
}

export function buildRecoveryGuidance(params: {
  moneySent: boolean;
  dataShared: boolean;
  onCall: boolean;
  physicalThreat: boolean;
}): RecoveryGuidance {
  const actions: RecoveryGuidance["actions"] = [];

  if (params.physicalThreat) {
    actions.push({
      id: "physical_emergency",
      title: "Immediate physical safety — Call 112",
      urgency: "critical",
      steps: [
        "Move to a safe, public, or well-lit place with people you trust if possible.",
        "Call 112 (India National Emergency Helpline) or local police immediately.",
        "Do not confront anyone making physical threats.",
      ],
    });
  }

  if (params.onCall) {
    actions.push({
      id: "end_ongoing_call",
      title: "Break the ongoing call safely",
      urgency: "critical",
      steps: [
        "End the phone or video call as soon as it is safe to do so.",
        "Do not transfer money or share OTPs, PINs, or passwords while on the line.",
        "Contact a trusted family member or friend nearby and verify any official claim independently.",
      ],
    });
  }

  if (params.moneySent) {
    actions.push({
      id: "financial_fraud_recovery",
      title: "If money was already sent — Act immediately",
      urgency: "critical",
      steps: [
        "Contact your bank, UPI app, or card provider immediately using their official helpline to report an unauthorized or fraudulent transfer.",
        "Call 1930 (India Cyber Financial Fraud Helpline) as soon as possible. Note: 1930 is for reporting cyber financial fraud, not for verifying whether a caller is genuine.",
        "File a complaint at https://cybercrime.gov.in and keep transaction IDs, UTR numbers, screenshots, and caller details safe if it is safe to do so.",
        "Do not send any additional money to 'unfreeze' accounts or recover funds. No tool or helpline can guarantee recovery of transferred funds.",
      ],
    });
  }

  if (params.dataShared) {
    actions.push({
      id: "credential_security",
      title: "If sensitive information was shared — Secure accounts",
      urgency: "high",
      steps: [
        "Contact your bank or relevant service provider through official channels to lock cards, UPI, or netbanking access if needed.",
        "Immediately change passwords, UPI PINs, and banking PINs from a trusted device.",
        "Review recent bank statements, SMS alerts, and active sessions for unauthorized activity, and report any incident on https://cybercrime.gov.in.",
        "Do not share new OTPs or credentials with anyone claiming they can fix the issue.",
      ],
    });
  }

  return {
    moneySent: params.moneySent,
    dataShared: params.dataShared,
    onCall: params.onCall,
    physicalThreat: params.physicalThreat,
    actions,
  };
}
