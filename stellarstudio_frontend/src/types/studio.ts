import { z } from "zod";

export const AppTemplateTypeSchema = z.enum(["membership", "checkout", "split"]);
export type AppTemplateType = z.infer<typeof AppTemplateTypeSchema>;

export const GeneratedAppSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  templateType: AppTemplateTypeSchema,
  priceUsd: z.number(),
  assetCode: z.literal("USDC"),
  contractId: z.string().regex(/^C[A-Z0-9]+$/, "Contract ID must start with C and contain valid alphanumeric characters"),
  deployTxHash: z.string(),
  createdAt: z.string(),
  features: z.array(z.string()),
});
export type GeneratedApp = z.infer<typeof GeneratedAppSchema>;

export const SimulationPreviewSchema = z.object({
  passed: z.boolean(),
  plainEnglishSummary: z.string(),
  balanceDelta: z.string(),
  functionName: z.string(),
  contractId: z.string(),
  estimatedFeeXlm: z.string(),
  errorReason: z.string().optional(),
});
export type SimulationPreview = z.infer<typeof SimulationPreviewSchema>;

export type BuildStageStatus = "waiting" | "in_progress" | "completed";

export interface BuildStage {
  id: number;
  label: string;
  status: BuildStageStatus;
}
