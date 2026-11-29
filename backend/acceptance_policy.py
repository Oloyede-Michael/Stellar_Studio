"""Select and describe Studio-owned acceptance suites."""

import re

CROWDFUNDING = "crowdfunding"
BROWSER_ONLY = "browser"


def project_suite(prompt: str, sources: dict[str, str]) -> str | None:
    request = prompt.lower()
    contract = sources["src/lib.rs"]
    if (re.search(r"\b(?:crowdfund\w*|launchjar)\b", request)
            or all(term in request for term in ("campaign", "pledge", "refund"))
            or all(re.search(rf"\bfn\s+{method}\s*\(", contract)
                   for method in ("create_campaign", "pledge", "claim_refund"))):
        return CROWDFUNDING
    return None


def suite_instructions(suite: str | None) -> str:
    if suite != CROWDFUNDING:
        return ""
    return (
        "Studio's crowdfunding acceptance suite invokes compiled Wasm with an empty constructor and the methods "
        "create_campaign(creator: Address, token: Address, goal: i128, deadline: u64) -> u32, "
        "pledge(id: u32, contributor: Address, amount: i128), collect(id: u32), "
        "and claim_refund(id: u32, contributor: Address). Methods may use typed Result for errors. "
        "For the simulated preview use #connect for connecting a demo wallet, #switch for switching wallets, "
        "#balance for the wallet's numeric token balance, #clock for numeric ledger time, #advance for advancing time, "
        "#goal and #deadline for numeric campaign inputs, #create to create a campaign, and #list for campaign cards. "
        "Give each card's buttons visible labels starting with Pledge, Collect, and Claim refund. "
        "Make a pledge of 10 tokens per click, or use an optional #pledge-amount numeric input to choose the amount. "
        "Connect and switch must select distinct demo wallets with sufficient test balances to pledge. "
        "The suite checks authorization, deadlines, payouts, refunds, and the click handlers."
    )
