# Chainwork Studio

Build smart contracts from a plain-English description. Choose a chain, run the build and tests in an isolated Modal workspace, try the interactive browser preview, and decide whether to deploy.

| Project | Prepared toolchain | Wallets | Deployment network |
| --- | --- | --- | --- |
| Solana | Rust, Agave CLI and the SBF compiler | Phantom, Solflare, Backpack and other compatible Wallet Standard wallets | Solana Devnet |
| Sui | Sui CLI, Move 2024 and Sui framework | Slush and other compatible Sui wallets | Sui Testnet |
| Solidity | Foundry, solc, forge-std and OpenZeppelin Contracts | MetaMask, Rabby, Coinbase Wallet and other EIP-6963 wallets | Ethereum Sepolia, Base Sepolia and Arbitrum Sepolia |

The agent can edit the contract, its tests, and the preview in each project. The workspace installs toolchains and dependencies in a reusable image. Compilation and tests run offline in a sandbox scoped to the signed-in user or browser session and project. Studio verifies the generated preview in a separate offline browser sandbox. The preview uses simulated data. Deployments use compiled artifacts and require wallet approval.

## Run the frontend

Use Node.js 22.12+.

```powershell
cd frontend
npm ci
npm run dev
```

Set these server-side variables in frontend/.env.local or in Vercel, then open the dashboard at http://localhost:3000/dashboard.

```dotenv
CHAINWORK_WORKSPACE_API=https://enionagbo--chainwork-studio-api.us-east.modal.run
CHAINWORK_WORKSPACE_API_TOKEN=wk-your-token-id.ws-your-token-secret
```

Use a Modal proxy token for the enionagbo workspace. The dashboard transports API requests through Next.js and keeps the token on the server. Use NEXT_PUBLIC_CHAINWORK_SOLANA_DEVNET_RPC if you have a browser-accessible Devnet RPC. Its URL is public. [Modal proxy authentication](https://modal.com/docs/guide/webhook-proxy-auth)

## Deploy the workspace API

Use Python 3.11+ and an authenticated Modal profile. Set STELLA_MODEL_SECRET to the name of a Modal secret containing the existing OpenAI-compatible model connection. The new API reuses that endpoint and does not create a second GPU service.

```powershell
cd backend
python -m pip install -r requirements.txt
$env:STELLA_MODEL_SECRET = 'stella-studio-model'
python -m modal deploy --profile enionagbo --env main --strategy=recreate modal_backend.py
```

The default app uses the chainwork-studio-projects Modal Volume and its own build queue. An in-place upgrade of the previous Stellar API uses CHAINWORK_MODAL_APP=stella-studio-api and keeps its original storage names. Existing projects open with their Stellar tools and wallet flow. New projects use the three choices above.

## Repository layout

- [frontend](frontend/) contains the dashboard, wallet discovery, testnet deployments, and same-origin workspace proxy.
- [backend/chain_projects](backend/chain_projects/) contains the chain-specific starters and common interactive preview.
- [backend/chain_runtime.py](backend/chain_runtime.py) provisions the Modal images and verifies build artifacts.
- [backend/chain_agent.py](backend/chain_agent.py) loads relevant official references and runs the draft, build and repair loop.
- [Backend configuration](backend/README.md) describes model setup, documentation lookup and legacy Stellar projects.
