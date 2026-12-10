export const projectChains = ["solana", "sui", "evm"] as const;
export type NewChain = (typeof projectChains)[number];
export type ProjectChain = NewChain | "stellar";

export const chains = {
  solana: { name: "Solana", network: "Solana Devnet", runtime: "Rust · Solana CLI", artifact: "program.so", docs: "https://solana.com/docs" },
  sui: { name: "Sui", network: "Sui Testnet", runtime: "Move · Sui CLI", artifact: "move-package.json", docs: "https://docs.sui.io" },
  evm: { name: "Solidity (EVM)", network: "EVM test networks", runtime: "Solidity · Foundry", artifact: "contract.json", docs: "https://getfoundry.sh/" },
  stellar: { name: "Stellar", network: "Stellar Testnet", runtime: "Rust · Stellar CLI", artifact: "contract.wasm", docs: "https://developers.stellar.org" },
} satisfies Record<ProjectChain, { name: string; network: string; runtime: string; artifact: string; docs: string }>;
