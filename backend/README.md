# Chainwork Studio backend

## Chainwork runtimes and agent references

Each project picks one build image. Solana uses Agave 3.1.10 and Rust 1.91.1, Sui uses the Testnet Sui 1.85.2 Move toolchain, and EVM uses Foundry 1.7.1 and Solidity 0.8.30. The images precompile the starter and cache its dependencies. The agent can only write the two contract files and three preview files. The workspace exports an artifact after contract tests and the independent browser check pass.

- Solana loads the pinned [Foundation skills](https://solana.com/skills) and queries the [Solana developer MCP](https://mcp.solana.com/) for build and account guidance.
- Sui reads pinned [Mysten Labs skills](https://docs.sui.io/skills) and targeted [Sui documentation](https://docs.sui.io/llms.txt) or [Move Book](https://move-book.com/) pages. To enable the authenticated [Sui MCP](https://docs.sui.io/getting-started/sui-mcp-server), set `CHAINWORK_SUI_DOCS_SECRET` to the name of a Modal secret containing `CHAINWORK_SUI_MCP_TOKEN`, a valid Sui MCP OAuth access token. Without a token, the worker uses the skills and public docs.
- Solidity uses the pinned [Solidity reference](https://docs.soliditylang.org/en/v0.8.30/) with [Foundry](https://getfoundry.sh/) and [OpenZeppelin Contracts](https://docs.openzeppelin.com/contracts/5.x/).

The compiler sandbox stays offline while the agent controller retrieves documentation. Existing Soroban projects use the Stellar adapter described below.

## Serve the workspace API

Run `python -m modal deploy --strategy=recreate modal_backend.py` from this directory after installing the requirements. The web function requires a Modal proxy token. The Next.js server forwards requests with that credential. The API container owns SQLite on the `chainwork-studio-projects` Volume. Builds run as separate Modal functions and the API records their results when a project is polled.

For local API development, run `python studio_server.py`. See the [frontend setup](../README.md#run-the-frontend) for the API URL and proxy configuration.

## Run the legacy Stellar smoke test

Use Python 3.11 or newer and an authenticated Modal profile. Run these commands from this directory.

```sh
python -m pip install -r requirements.txt
python -m modal run contract_runtime.py::smoke
```

The first run builds the image with Rust 1.91.1, the `wasm32v1-none` target, Stellar CLI 30.0.1, the dependencies in `Cargo.lock`, Node and esbuild. The smoke test opens two isolated projects with the same project ID under different users, checks that their edits are separate, and builds and tests the first project. If the run passes, it writes `build/stella_starter.wasm` and prints its SHA-256 digest.

## Legacy Stellar project templates

Choose a template in **New project** and select **Build & test**. Each project receives its own copy of the template source. The browser previews are local simulations you can try before deploying to Testnet.

On an untouched Digest registry starter, **Generate and test** can apply a verified template when it matches the prompt. The agent runs the build and tests on the resulting project.

| Template | Contract behavior |
| --- | --- |
| Digest registry | Only the owner can store a digest. |
| Account counter | Every account starts at zero and authorizes changes to its own count. |
| Loan requests | Borrowers authorize requests. The administrator disburses each amount once from their own balance using the configured token. |

For **Loan requests**, the constructor takes `owner` and a `token` contract address. For Testnet XLM, use `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` and fund the administrator's Testnet account. Disbursement amounts use the token's base units. [Stellar Asset Contract](https://developers.stellar.org/docs/tokens/stellar-asset-contract)

To compile the contracts, run their tests, and bundle all three previews in Modal:

```powershell
python -m modal run contract_runtime.py::verify_templates
```

## Connect the agent

Point the CLI at an OpenAI-compatible vLLM deployment. Configure the endpoint to support tool calls. See the [Qwen3.8-27B serving recipe](https://recipes.vllm.ai/Qwen/Qwen3.8-27B) for the parser settings.

```powershell
$env:STELLA_MODEL_BASE_URL = 'https://your-model-endpoint.modal.run/v1'
$env:STELLA_MODEL_NAME = 'Qwen/Qwen3.8-27B'
python -m modal run contract_runtime.py::agent --prompt "Build an owner-controlled approval registry"
```

Set `STELLA_MODEL_API_KEY` in the invoking process if the endpoint expects bearer authentication. For Modal proxy authentication, use the proxy token ID and secret joined with a period. [Modal proxy token guide](https://modal.com/docs/guide/webhook-proxy-auth)

### Deploy the hosted model

The private Modal web endpoint serves Qwen3.8-27B-FP8 on one RTX PRO 6000. It caches model weights and compiled kernels in Modal Volumes and scales to zero after five idle minutes. Studio serves routine tool calls with thinking disabled and enables it when the same compiler error recurs or source progress stalls. An unchanged template and its original prompt go directly to the sandbox build and tests.

```powershell
python -m modal deploy --env main modal_model.py
```

Use the service URL printed by the deployment. Create a Modal Secret called `stella-studio-model` in that environment with these values. [RTX PRO 6000 on Modal](https://modal.com/docs/guide/gpu) · [Proxy tokens](https://modal.com/docs/guide/webhook-proxy-auth)

| Secret key | Value |
| --- | --- |
| `STELLA_MODEL_BASE_URL` | The endpoint service URL followed by `/v1` |
| `STELLA_MODEL_NAME` | The endpoint's served model name, `stella-studio-qwen` |
| `STELLA_MODEL_API_KEY` | A model proxy token ID and secret joined by a period |

Deploy the workspace API from this directory with the secret attached. Include this setting on subsequent redeploys to keep **Generate and test** enabled.

```powershell
$env:STELLA_MODEL_SECRET = 'stella-studio-model'
$env:STELLA_MODEL_URL_OVERRIDE = 'https://your-rtx-model-endpoint.modal.direct/v1'
python -m modal deploy --env main --strategy=recreate modal_backend.py
```

`STELLA_MODEL_URL_OVERRIDE` lets an existing deployment reuse its model name and proxy token while replacing the URL stored in the secret. If the secret already points to the RTX endpoint, omit the override.

Modal deployments with `STELLA_MODEL_SECRET` use OpenCode for **Generate and test** by default. OpenCode receives the current source, pinned Stellar guidance, verified examples, and compiler diagnostics. Modal injects the model credential on outbound requests to the configured Qwen endpoint. OpenCode edits project source, and Studio verifies the draft in its offline compiler and acceptance sandbox before publishing artifacts. Studio saves the latest draft if the repair run ends without a passing build. Set `STELLA_AGENT_RUNNER=studio` to use the previous agent.

The CLI exports the generated Rust project and Wasm under `build/generated` after a passing build. Use `--output` to give another run its own destination.

## Stellar references

The controller supplies the [Soroban reference](docs/stellar/soroban-contracts.md) at the beginning of each run. The model can call `read_stellar_docs` for a specific topic as its task requires. These lookups use local files in the controller process, so the isolated build sandbox can stay offline.

The [reference index](docs/stellar/README.md) shows what each topic covers. The [source inventory](docs/stellar/sources.md) records the exact upstream revision reviewed for Stellar's Build Applications and Agentic Payments sections.

## Embed the runtime in Studio

Instantiate one `UserRuntimes` registry per backend process using a running or deployed Modal app. Call `open` with the signed-in user's ID and an authorized project ID. Pass that runtime to `build_contract` with the model endpoint. The model sees build and test logs and can revise the code and try again.

The controller adds the relevant source lines and a verified SDK example to diagnostics when available. It reruns Rust tests first for changes limited to a failing test file. Passing a narrow test run still requires full workspace verification before export. If a requested app still has the untouched starter preview or tests, the agent continues working. Progress can extend past the old fixed turn count. The controller leaves time to return the current draft and diagnostic log before Modal's worker timeout.

### Independent acceptance checks

Every build checks that its bundled preview starts in Chromium under the same iframe policy as Studio. Crowdfunding projects also run Studio-owned contract and browser checks. The contract checks load the compiled Wasm and verify authorization, deadlines, token movements, payout, and one-time refunds. The browser checks use simulated wallets and exercise campaign creation, pledging, collection, and refunds.

Studio runs the checks in a separate offline Modal sandbox and supplies only the bundled preview and compiled Wasm. Generated files and tests cannot overwrite the test harness through the workspace. The Build log shows acceptance failures and the agent can repair them. A failed check withholds the verified Wasm and preview. The crowdfunding suite stays with the project across later manual builds and agent edits.

Each active user/project pair has its own writable Modal Sandbox. Hosted builds keep their sandbox open during inference and close it when the build ends, with a 30-minute maximum lifetime. The shared image includes precompiled Rust dependencies for Wasm builds and native tests. Sandboxes rebuild and test the project's source with outbound networking blocked. The starter supports edits to `src/lib.rs`, `src/test.rs`, and the HTML, CSS and JavaScript files in `preview/`. Studio restores those files from its SQLite project store on each build.

## Deploy a build

After a passing build, open **Deployment options** in the dashboard to simulate the Wasm upload and contract creation on Testnet. Studio checks the Wasm against the build digest and sends each reviewed transaction to the connected wallet for approval. The starter's `owner` constructor argument defaults to the wallet's public address.

The wallet signs in the browser, and the model endpoint credentials stay in the backend process. You can also download the Wasm and deploy it with [Stellar Lab](https://lab.stellar.org/).
