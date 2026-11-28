# Stellar Studio

Build a Soroban contract, test it in a private Modal Sandbox, and preview its interface in the browser. Each workspace can export its Wasm or use a wallet for optional Testnet deployment.

## Repository layout

- [`frontend/`](frontend/) contains the Next.js dashboard, Stellar tools, and wallet integration.
- [`backend/`](backend/) contains the workspace API, contract agent, and Modal Sandbox runtime.
- [`backend/contracts/starter/`](backend/contracts/starter/) contains the Rust starter contract, tests, and browser preview.
- [`backend/docs/stellar/`](backend/docs/stellar/) contains the Stellar references the agent reads at runtime.

## Run locally

Start the workspace API in one terminal with Python 3.11+ and an authenticated Modal CLI profile.

```powershell
cd backend
python -m pip install -r requirements.txt
python studio_server.py
```

In another terminal, from the repository root, start the Next.js app with Node.js 22.12+.

```powershell
cd frontend
npm ci
npm run dev
```

Open [the dashboard](http://localhost:3000/dashboard) to create a project. **Build & test** works with the starter or with edited files. **Generate and test** also needs an OpenAI-compatible model endpoint. Set `STELLA_MODEL_BASE_URL` (ending in `/v1`), `STELLA_MODEL_NAME`, and, when needed, `STELLA_MODEL_API_KEY` in the backend process. [Agent setup](backend/README.md) · [Stellar references](backend/docs/stellar/README.md)

## Stellar tools

Open **Stellar tools** in the dashboard sidebar to use Testnet account lookup and funding, the transaction builder and envelope review, XDR conversion and comparison, the RPC and Horizon explorers, contract inspection, and message signing and verification. The transaction builder supports XLM, issued assets, trustlines, and fee bumps. Review the envelope before approving it in your wallet.

The **Saved** menu stores public contract IDs and transaction hashes in the current browser. The keypair tool generates a throwaway test key in memory and clears it when you leave the tool.

## Workspace and wallet

- The local app assigns a private session cookie and saves projects in `backend/data/studio.sqlite3`. A returning browser can reopen source, build logs, preview and Wasm. The same project is restored from disk if its sandbox expires. In this prototype the session belongs to the browser profile. A signed-in account service is needed for access across devices.
- Every active project gets a separate network-blocked Modal Sandbox. Its image includes the pinned Rust toolchain, Stellar CLI, Cargo dependencies, Node and esbuild. The agent can edit the two Rust files and three lightweight preview files. The app renders the compiled preview in an isolated frame.
- **Connect wallet** opens Stellar Wallets Kit with Varial, xBull, Hana, Albedo, and Rabet. Studio requests Testnet signatures and submits to Testnet RPC. For Varial, select Testnet in the extension before signing. Review the simulated Wasm upload and instance creation separately and approve each transaction in your wallet. Testnet XLM is needed for the source account and transaction fees. [Fund a Stellar Testnet account](https://lab.stellar.org/account/fund)
