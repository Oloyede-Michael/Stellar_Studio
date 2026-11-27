export type BuildStageStatus = "waiting" | "in_progress" | "completed";

export interface BuildStage {
  id: number;
  label: string;
  status: BuildStageStatus;
}

export type TemplateType = "membership" | "checkout" | "split";

export interface GeneratedApp {
  id: string;
  type: TemplateType;
  title: string;
  tagline: string;
  description: string;
  asset: string;
  amount: number;
  billingType: string;
  contractId: string;
  contractName: string;
  functionName: string;
  functionArgs: string;
  simulationExplanation: string;
  shareableUrl: string;
  contractCodeSnippet: string;
}
