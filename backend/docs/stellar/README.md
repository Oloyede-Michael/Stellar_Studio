# Stellar references for the Studio agent

These notes use Stellar's official application and agentic-payment guides to help the agent choose the right components, recognize dependencies and test the resulting behavior. [Build Applications](https://developers.stellar.org/docs/build/apps/index) · [Agentic Payments](https://developers.stellar.org/docs/build/agentic-payments/index)

| Prompt or design question | Reference topic |
| --- | --- |
| Build a Rust contract, check who can write, or choose storage | [soroban-contracts](soroban-contracts.md) |
| Connect a wallet, generate a typed frontend client, sign or deploy | [browser-dapps](browser-dapps.md) |
| Design the interactive local preview and its role, workflow, and feedback states | [preview-design](preview-design.md) |
| Make a USDC checkout, add a trustline, or exchange assets in a payment | [classic-payments](classic-payments.md) |
| Add cash ramps, customer onboarding, quotes or wallet recovery | [wallets-anchors](wallets-anchors.md) |
| Sign in with a passkey and sponsor transaction fees | [passkey-wallets](passkey-wallets.md) |
| Read payments from history or build an index | [ledger-ingestion](ledger-ingestion.md) |
| Verify a proof or design a private asset workflow | [privacy-zk](privacy-zk.md) |
| Sell a pay-per-call API through a facilitator or build a buyer client | [x402](x402.md) |
| Settle each HTTP charge directly or batch signed vouchers in a channel | [mpp](mpp.md) |

## Where code runs

The current sandbox builds and tests Soroban Rust and bundles a lightweight browser preview with pinned offline dependencies. The model can use application and payment references when designing the contract's interface or explaining how a separate app would call it. Full framework, Swift and Go app builds need their own toolchains. Live Testnet RPC, wallet approval, relayers and spending policy belong to the application boundary.

The agent starts with local Soroban design and testing guidance adapted from the Stellar developer skill. It can also call `lookup_stellar_docs` for authorization, storage, tokens, testing, cross-contract calls, and builds. The controller sends fixed public queries to the official Stellar Docs MCP endpoint and returns short excerpts. For exact SDK 30 APIs, use the pinned workspace and verified examples. If live search is unavailable, the agent continues with its local notes and examples. [Building with AI](https://developers.stellar.org/docs/build/building-with-ai) · [Stellar Skills](https://skills.stellar.org/)

The [source inventory](sources.md) lists every page in the two reviewed source trees and identifies the repository revision.
