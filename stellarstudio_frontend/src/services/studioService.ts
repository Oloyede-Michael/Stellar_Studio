import {
  GeneratedApp,
  GeneratedAppSchema,
  SimulationPreview,
  SimulationPreviewSchema,
  AppTemplateType,
} from "@/types/studio";

export interface IStudioService {
  generateApp(prompt: string): Promise<GeneratedApp>;
  simulateTransaction(walletAddress: string, app: GeneratedApp): Promise<SimulationPreview>;
  submitTransaction(walletAddress: string, app: GeneratedApp): Promise<{ txHash: string; updatedBalance: number }>;
  getBalance(walletAddress: string): Promise<number>;
  addTestFunds(walletAddress: string, amount?: number): Promise<number>;
  getApps(): Promise<GeneratedApp[]>;
}

const STORAGE_KEYS = {
  BALANCE: "stellarstudio_balance_v1",
  APPS: "stellarstudio_apps_v1",
};

const DEFAULT_SAMPLE_APP: GeneratedApp = {
  id: "app_orbit_membership",
  name: "The Inner Orbit Membership",
  description: "Monthly research dispatches, architecture teardowns, and private protocol discord access.",
  templateType: "membership",
  priceUsd: 15.0,
  assetCode: "USDC",
  contractId: "CA7K9Y4M2Z8Q5D1P0X9A4B3C2D1E0F9A8B7C6D5E3F2A1B0C9D8E7F6A5B4C3D2",
  deployTxHash: "7b3a98c4d1e2f567890abcdef1234567890abcdef1234567890abcdef1234567",
  createdAt: "2026-11-28 00:00:00",
  features: [
    "Bi-weekly Soroban architecture reviews",
    "Verified developer Discord passkey role",
    "Instant monthly automated settlement in USDC",
  ],
};

function getRandomHex(len = 64): string {
  return Array.from({ length: len }, () => Math.floor(Math.random() * 16).toString(16)).join("");
}

function getRandomContractId(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let result = "C";
  for (let i = 0; i < 55; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export class MockStudioService implements IStudioService {
  private initialBalance = 250.0;

  private readStorage<T>(key: string, fallback: T): T {
    if (typeof window === "undefined") return fallback;
    try {
      const val = localStorage.getItem(key);
      return val ? (JSON.parse(val) as T) : fallback;
    } catch {
      return fallback;
    }
  }

  private writeStorage<T>(key: string, value: T): void {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // quota or private browsing safeguard
    }
  }

  async getBalance(_walletAddress: string): Promise<number> {
    return this.readStorage<number>(STORAGE_KEYS.BALANCE, this.initialBalance);
  }

  async addTestFunds(_walletAddress: string, amount = 100): Promise<number> {
    try {
      await fetch("/api/faucet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address: _walletAddress, amountUsdc: amount }),
      });
    } catch {
      // ignore
    }
    const current = await this.getBalance(_walletAddress);
    const updated = current + amount;
    this.writeStorage(STORAGE_KEYS.BALANCE, updated);
    return updated;
  }

  async getApps(): Promise<GeneratedApp[]> {
    const apps = this.readStorage<GeneratedApp[]>(STORAGE_KEYS.APPS, [DEFAULT_SAMPLE_APP]);
    return apps;
  }

  async generateApp(prompt: string): Promise<GeneratedApp> {
    const lower = prompt.toLowerCase();

    let templateType: AppTemplateType = "membership";
    let name = "The Inner Orbit Membership";
    let description = "Monthly research dispatches, architecture teardowns, and private protocol discord access.";
    let priceUsd = 15.0;
    let features = [
      "Instant passkey authentication",
      "Automated USDC subscription billing",
      "Sub-second settlement on Stellar Testnet",
    ];

    const priceMatch = prompt.match(/\$(\d+(\.\d+)?)/) || prompt.match(/(\d+(\.\d+)?)\s*(usdc|usd|\$)/i);
    if (priceMatch && priceMatch[1]) {
      const parsedPrice = parseFloat(priceMatch[1]);
      if (!isNaN(parsedPrice) && parsedPrice > 0) {
        priceUsd = parsedPrice;
      }
    }

    if (lower.includes("split") || lower.includes("revenue") || lower.includes("royalty") || lower.includes("divide")) {
      templateType = "split";
      name = "Team Revenue Splitter";
      description = `Atomic disbursement protocol routing ${priceUsd} USDC across multiple team wallets with zero custody lag.`;
      features = [
        "50% Core Engineering disbursement",
        "30% Product & Design allocation",
        "20% Protocol Treasury reserve",
      ];
    } else if (
      lower.includes("checkout") ||
      lower.includes("product") ||
      lower.includes("buy") ||
      lower.includes("purchase") ||
      lower.includes("sdk")
    ) {
      templateType = "checkout";
      name = "Digital Product Checkout";
      description = `Instant digital product checkout with automated cryptographic fulfillment for ${priceUsd} USDC.`;
      features = [
        "One-click passkey payment authorization",
        "Encrypted instant license credential minting",
        "Direct non-custodial receipt generation",
      ];
    } else {
      templateType = "membership";
      name = "Creator Membership Pass";
      description = `Recurring ${priceUsd} USDC monthly membership pass with automated milestone entitlement verification.`;
      features = [
        "Tier-based token-gated community access",
        "Monthly automated USDC subscription execution",
        "Verifiable membership badge credential",
      ];
    }

    const now = new Date().toISOString().replace("T", " ").substring(0, 19);
    const newApp: GeneratedApp = {
      id: `app_${templateType}_${Date.now()}`,
      name,
      description,
      templateType,
      priceUsd,
      assetCode: "USDC",
      contractId: getRandomContractId(),
      deployTxHash: getRandomHex(64),
      createdAt: now,
      features,
    };

    const validated = GeneratedAppSchema.parse(newApp);

    const existing = await this.getApps();
    this.writeStorage(STORAGE_KEYS.APPS, [validated, ...existing.filter((a) => a.id !== validated.id)]);

    return validated;
  }

  async simulateTransaction(walletAddress: string, app: GeneratedApp): Promise<SimulationPreview> {
    const balance = await this.getBalance(walletAddress);
    const truncatedWallet = `${walletAddress.substring(0, 4)}...${walletAddress.substring(walletAddress.length - 4)}`;
    const truncatedContract = `${app.contractId.substring(0, 6)}...${app.contractId.substring(app.contractId.length - 4)}`;

    const functionName =
      app.templateType === "membership"
        ? "subscribe"
        : app.templateType === "checkout"
        ? "checkout"
        : "distribute_split";

    if (balance < app.priceUsd) {
      return SimulationPreviewSchema.parse({
        passed: false,
        plainEnglishSummary: `Transaction cannot proceed: your current balance ($${balance.toFixed(
          2
        )} USDC) is insufficient to fund $${app.priceUsd.toFixed(2)} USDC.`,
        balanceDelta: `-$${app.priceUsd.toFixed(2)} USDC`,
        functionName,
        contractId: truncatedContract,
        estimatedFeeXlm: "0.0001 XLM",
        errorReason: "Insufficient USDC balance",
      });
    }

    let summary = "";
    if (app.templateType === "membership") {
      summary = `Transfers ${app.priceUsd.toFixed(2)} USDC from your wallet (${truncatedWallet}) and activates ${app.name} on Stellar Testnet.`;
    } else if (app.templateType === "checkout") {
      summary = `Transfers ${app.priceUsd.toFixed(2)} USDC from your wallet (${truncatedWallet}) and issues verified access credentials for ${app.name}.`;
    } else {
      summary = `Transfers ${app.priceUsd.toFixed(2)} USDC from your wallet (${truncatedWallet}) and performs atomic multi-party disbursement via Soroban.`;
    }

    return SimulationPreviewSchema.parse({
      passed: true,
      plainEnglishSummary: summary,
      balanceDelta: `-${app.priceUsd.toFixed(2)} USDC`,
      functionName,
      contractId: truncatedContract,
      estimatedFeeXlm: "0.0001 XLM",
    });
  }

  async submitTransaction(
    walletAddress: string,
    app: GeneratedApp
  ): Promise<{ txHash: string; updatedBalance: number }> {
    const current = await this.getBalance(walletAddress);
    const updatedBalance = Math.max(0, current - app.priceUsd);
    this.writeStorage(STORAGE_KEYS.BALANCE, updatedBalance);

    return {
      txHash: getRandomHex(64),
      updatedBalance,
    };
  }
}

export class StellarStudioService implements IStudioService {
  private fallback = new MockStudioService();

  async generateApp(prompt: string): Promise<GeneratedApp> {
    return this.fallback.generateApp(prompt);
  }

  async simulateTransaction(walletAddress: string, app: GeneratedApp): Promise<SimulationPreview> {
    return this.fallback.simulateTransaction(walletAddress, app);
  }

  async submitTransaction(
    walletAddress: string,
    app: GeneratedApp
  ): Promise<{ txHash: string; updatedBalance: number }> {
    return this.fallback.submitTransaction(walletAddress, app);
  }

  async getBalance(walletAddress: string): Promise<number> {
    return this.fallback.getBalance(walletAddress);
  }

  async addTestFunds(walletAddress: string, amount?: number): Promise<number> {
    return this.fallback.addTestFunds(walletAddress, amount);
  }

  async getApps(): Promise<GeneratedApp[]> {
    return this.fallback.getApps();
  }
}

const isMock = process.env.NEXT_PUBLIC_USE_MOCK_CONTRACT !== "false";

export const studioService: IStudioService = isMock
  ? new MockStudioService()
  : new StellarStudioService();
