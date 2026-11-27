export type AgreementStatus = "Settled" | "Locked" | "Pending" | "Draft";

export interface Agreement {
  id: string;
  vaultId: string;
  title: string;
  counterpartyName: string;
  counterpartyAddress: string;
  amount: number;
  status: AgreementStatus;
  createdAt: string;
  settledAt?: string;
  milestoneDescription: string;
  txHash: string;
  verificationMethod: string;
}

export interface MetricSummary {
  totalLocked: number;
  availableBalance: number;
  completedSettlements: number;
  activeCount: number;
  settledCount: number;
}
