# Stellar Studio

Build a Soroban contract, test it in a private Modal Sandbox, and preview its interface in the browser. Each workspace can export its Wasm or use a wallet for optional Testnet deployment.

## Repository layout

- [`frontend/`](frontend/) contains the Next.js dashboard, Stellar tools, and wallet integration.
- [`backend/`](backend/) contains the workspace API, contract agent, and Modal Sandbox runtime.
- [`backend/contracts/starter/`](backend/contracts/starter/) contains the Rust starter contract, tests, and browser preview.
- [`backend/docs/stellar/`](backend/docs/stellar/) contains the Stellar references the agent reads at runtime.

## Run Studio with a hosted backend

Deploy the workspace API once with Python 3.11+ and an authenticated Modal profile. Use `recreate` for updates so a single API container owns the SQLite database.

```powershell
cd backend
python -m pip install -r requirements.txt
python -m modal deploy --strategy=recreate modal_backend.py
```

Create a Modal proxy token for the API and use its ID and secret joined with a period. Set these server-side values in `frontend/.env.local` or in your Next.js host's environment. [Modal proxy tokens](https://modal.com/docs/guide/webhook-proxy-auth)

```dotenv
STELLA_WORKSPACE_API=https://your-workspace--stella-studio-api.modal.run
STELLA_WORKSPACE_API_TOKEN=wk-your-token-id.ws-your-token-secret
```

Start the Next.js app from the repository root with Node.js 22.12+.

```powershell
cd frontend
npm ci
npm run dev
```

Open [the dashboard](http://localhost:3000/dashboard). Next.js handles the workspace requests and forwards them to Modal. The browser uses the same Studio URL for sessions and artifact downloads. **Generate and test** requires a separate OpenAI-compatible model endpoint. [Agent setup](backend/README.md) · [Stellar references](backend/docs/stellar/README.md)

### Run the Python API locally

From `backend/`, install the requirements and run `python studio_server.py`. Set `STELLA_WORKSPACE_API=http://127.0.0.1:8090` in the Next.js terminal to use it. The local URL is also the default when the setting is empty.

## Stellar tools

Open **Stellar tools** in the dashboard sidebar to use Testnet account lookup and funding, the transaction builder and envelope review, XDR conversion and comparison, the RPC and Horizon explorers, contract inspection, and message signing and verification. The transaction builder supports XLM, issued assets, trustlines, and fee bumps. Review the envelope before approving it in your wallet.

The **Saved** menu stores public contract IDs and transaction hashes in the current browser. The keypair tool generates a throwaway test key in memory and clears it when you leave the tool.

## Workspace and wallet

- Studio assigns a private browser session cookie. The hosted API stores projects on the `stella-studio-projects` Modal Volume. The local API uses `backend/data/studio.sqlite3`. Each store keeps source, build logs, previews, and Wasm independently.
- Every active project gets a separate network-blocked Modal Sandbox. Its image includes the pinned Rust toolchain, Stellar CLI, Cargo dependencies, Node and esbuild. The agent can edit the two Rust files and three lightweight preview files. The app renders the compiled preview in an isolated frame.
- **Connect wallet** opens Stellar Wallets Kit with Varial, xBull, Hana, Albedo, and Rabet. Studio requests Testnet signatures and submits to Testnet RPC. For Varial, select Testnet in the extension before signing. Review the simulated Wasm upload and instance creation separately and approve each transaction in your wallet. Testnet XLM is needed for the source account and transaction fees. [Fund a Stellar Testnet account](https://lab.stellar.org/account/fund)
