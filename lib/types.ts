export type RiskLevel =
  | "HIGH"
  | "CAUTION"
  | "NO_CLEAR_SIGNS"
  | "OUT_OF_SCOPE"
  | "UNAVAILABLE";

export type ScamScope =
  | "digital_arrest"
  | "other_scam"
  | "unclear"
  | "ordinary";

export type ContextType =
  | "current_claim"
  | "reported_past"
  | "educational"
  | "unclear";

export type SignalType =
  | "authority_claim"
  | "arrest_threat"
  | "urgent_deadline"
  | "secrecy_isolation"
  | "stay_on_call"
  | "transfer_demand"
  | "sensitive_data_demand"
  | "remote_access_demand"
  | "independent_verification_discouraged"
  | "official_channel_verification";

export type SignalStatus = "present" | "negated" | "unclear";

export type HarmStatus =
  | "none_reported"
  | "money_sent"
  | "data_shared"
  | "both"
  | "unknown";

export type ClarificationType =
  | "none"
  | "who_called"
  | "what_requested"
  | "whether_paid";

export type TriState = "yes" | "no" | "unknown";

export interface AnalyzeRequest {
  text: string;
  moneySent?: TriState;
  dataShared?: TriState;
  onCall?: TriState;
}

export interface UserFlags {
  moneySent: TriState;
  dataShared: TriState;
  onCall: TriState;
}

export interface ExtractedSignal {
  type: SignalType;
  quote: string;
  status: SignalStatus;
}

export interface ExtractedEvidence {
  scope: ScamScope;
  context: ContextType;
  signals: ExtractedSignal[];
  harm: HarmStatus;
  clarification: ClarificationType;
}

export interface GroundedEvidenceItem {
  type: SignalType;
  quote: string;
}

export interface ValidatedEvidence {
  scope: ScamScope;
  context: ContextType;
  presentSignals: GroundedEvidenceItem[];
  negatedSignals: GroundedEvidenceItem[];
  harm: HarmStatus;
  clarification: ClarificationType;
  hadPresentSignalsBeforeGrounding: boolean;
  allPresentSignalsFabricated: boolean;
  droppedQuoteCount: number;
}

export interface RecoveryGuidance {
  moneySent: boolean;
  dataShared: boolean;
  onCall: boolean;
  physicalThreat: boolean;
  actions: {
    id: string;
    title: string;
    urgency: "critical" | "high" | "standard";
    steps: string[];
  }[];
}

export interface AnalyzeResponse {
  risk: RiskLevel;
  scope: ScamScope;
  reasonCodes: string[];
  evidence: {
    type: string;
    quote: string;
  }[];
  summary: string;
  immediateAction: string;
  nextSteps: string[];
  followUpQuestion: string | null;
  source: "ai+rules" | "rules_fallback";
  analysisStatus: "complete" | "partial" | "unavailable";
  recovery: RecoveryGuidance;
}
