import { z } from "zod";

export const MAX_INPUT_LENGTH = 4000;
export const MAX_REQUEST_BYTES = 16 * 1024; // 16 KB

export const TriStateSchema = z.enum(["yes", "no", "unknown"]);

export const AnalyzeRequestSchema = z
  .object({
    text: z
      .string({
        required_error: "Please describe what happened.",
        invalid_type_error: "Description must be text.",
      })
      .transform((value) => value.trim())
      .refine((value) => value.length > 0, {
        message: "Please enter a description before checking.",
      })
      .refine((value) => value.length <= MAX_INPUT_LENGTH, {
        message: `Description must be ${MAX_INPUT_LENGTH} characters or fewer.`,
      }),
    moneySent: TriStateSchema.optional().default("unknown"),
    dataShared: TriStateSchema.optional().default("unknown"),
    onCall: TriStateSchema.optional().default("unknown"),
  })
  .strict();

export const SignalTypeSchema = z.enum([
  "authority_claim",
  "arrest_threat",
  "urgent_deadline",
  "secrecy_isolation",
  "stay_on_call",
  "transfer_demand",
  "sensitive_data_demand",
  "remote_access_demand",
  "independent_verification_discouraged",
  "official_channel_verification",
]);

export const SignalStatusSchema = z.enum(["present", "negated", "unclear"]);

export const ScamScopeSchema = z.enum([
  "digital_arrest",
  "other_scam",
  "unclear",
  "ordinary",
]);

export const ContextTypeSchema = z.enum([
  "current_claim",
  "reported_past",
  "educational",
  "unclear",
]);

export const HarmStatusSchema = z.enum([
  "none_reported",
  "money_sent",
  "data_shared",
  "both",
  "unknown",
]);

export const ClarificationTypeSchema = z.enum([
  "none",
  "who_called",
  "what_requested",
  "whether_paid",
]);

export const ExtractedSignalSchema = z.object({
  type: SignalTypeSchema,
  quote: z.string().max(300),
  status: SignalStatusSchema,
});

export const ExtractedEvidenceSchema = z.object({
  scope: ScamScopeSchema,
  context: ContextTypeSchema,
  signals: z.array(ExtractedSignalSchema).max(20),
  harm: HarmStatusSchema,
  clarification: ClarificationTypeSchema,
});

export const RiskLevelSchema = z.enum([
  "HIGH",
  "CAUTION",
  "NO_CLEAR_SIGNS",
  "OUT_OF_SCOPE",
  "UNAVAILABLE",
]);

export const AnalyzeResponseSchema = z.object({
  risk: RiskLevelSchema,
  scope: ScamScopeSchema,
  reasonCodes: z.array(z.string()),
  evidence: z.array(
    z.object({
      type: z.string(),
      quote: z.string(),
    })
  ),
  summary: z.string(),
  immediateAction: z.string(),
  nextSteps: z.array(z.string()),
  followUpQuestion: z.string().nullable(),
  source: z.enum(["ai+rules", "rules_fallback"]),
  analysisStatus: z.enum(["complete", "partial", "unavailable"]),
  recovery: z.object({
    moneySent: z.boolean(),
    dataShared: z.boolean(),
    onCall: z.boolean(),
    physicalThreat: z.boolean(),
    actions: z.array(
      z.object({
        id: z.string(),
        title: z.string(),
        urgency: z.enum(["critical", "high", "standard"]),
        steps: z.array(z.string()),
      })
    ),
  }),
});
