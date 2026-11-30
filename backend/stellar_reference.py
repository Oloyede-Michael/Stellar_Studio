"""Reviewed Stellar references served by the agent controller."""

import asyncio
from pathlib import Path

DOCS_ROOT = Path(__file__).resolve().parent / "docs" / "stellar"
STELLAR_DOCS_MCP = "https://developers.stellar.org/mcp"
LOOKUP_TOPICS = {
    "authorization": "Soroban require_auth MockAuth MockAuthInvoke nested authorization testing",
    "storage": "Soroban storage persistent instance temporary TTL state archival extend_ttl",
    "tokens": "Soroban StellarAssetClient mint testutils register_stellar_asset_contract_v2 TokenClient transfer",
    "testing": "Soroban SDK contract testutils Env register generated client try_ contract errors tests",
    "cross-contract": "Soroban cross-contract calls authorize_as_current_contract contract client SDK",
    "build": "Soroban SDK 30 Stellar CLI 30 contract build wasm32v1-none",
}
DOC_TOPICS = {
    "soroban-contracts": "Rust SDK 30, contract state, authorization, tests, Wasm and deployment",
    "browser-dapps": "frontend templates, generated bindings, wallet signing and Stellar RPC",
    "preview-design": "interactive local previews, role-aware workflows, responsive layouts, and feedback",
    "classic-payments": "XLM and issued assets, trustlines, path payments, BasicPay and Swift",
    "wallets-anchors": "Wallet SDK, custody, funding, SEP-1/6/7/10/12/24/30/31/38",
    "passkey-wallets": "WebAuthn, Smart Account Kit, guestbook, relayer and indexer",
    "ledger-ingestion": "recent queries, RPC history, Galexie, CDP, Go Ingest SDK and backfill",
    "privacy-zk": "privacy pools, confidential tokens, verifiers, BN254 and Poseidon",
    "x402": "paid HTTP APIs, facilitator verification, Bazaar discovery, buyer limits and USDC",
    "mpp": "direct Charge payments, pull and push, sponsored fees and Session channels",
}


def read_stellar_docs(topic: str) -> str:
    if not isinstance(topic, str) or topic not in DOC_TOPICS:
        raise ValueError("Unknown Stellar topic. Choose one of: " + ", ".join(DOC_TOPICS))
    return (DOCS_ROOT / f"{topic}.md").read_text(encoding="utf-8")


async def _search_stellar_docs(query: str, timeout: float) -> tuple[str, ...]:
    from httpx import AsyncClient, HTTPError
    from mcp import ClientSession, McpError
    from mcp.client.streamable_http import streamable_http_client
    from mcp.types import TextContent

    try:
        async with asyncio.timeout(timeout):
            async with AsyncClient(headers={"User-Agent": "StellarStudio/1.0"}) as http:
                async with streamable_http_client(STELLAR_DOCS_MCP, http_client=http) as (read, write, _):
                    async with ClientSession(read, write) as session:
                        await session.initialize()
                        result = await session.call_tool("search_stellar_developer_docs", {"query": query})
                        if not result.isError:
                            snippets = (item.text.strip()[:1600] for item in result.content[:3]
                                        if isinstance(item, TextContent))
                            return tuple(text for text in snippets if text)
    except (TimeoutError, HTTPError, McpError, ExceptionGroup):
        pass
    return ()


def lookup_stellar_docs(topic: str, *, time_budget: float) -> tuple[str, ...]:
    """Search public docs with a predefined query, without forwarding project data."""
    if not isinstance(topic, str) or topic not in LOOKUP_TOPICS:
        raise ValueError("Unknown Stellar lookup topic. Choose one of: " + ", ".join(LOOKUP_TOPICS))
    if time_budget <= 0:
        return ()
    return asyncio.run(_search_stellar_docs(LOOKUP_TOPICS[topic], min(8, time_budget)))
