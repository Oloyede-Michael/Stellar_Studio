"""Reviewed Stellar references served by the agent controller."""

from pathlib import Path

DOCS_ROOT = Path(__file__).resolve().parent / "docs" / "stellar"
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
