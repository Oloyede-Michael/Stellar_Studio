# Wallets, anchors, and SEPs

For app onboarding, use the existing wallet connection unless the app itself needs to implement a wallet. For a wallet implementation, choose custody and recovery before writing transaction logic. The Wallet SDK covers typical account, payment, trustline, sponsorship, XDR and Horizon actions and wraps anchor protocols. Examples are available for TypeScript, Flutter/Dart, and Swift in the reviewed source. The upstream guide source marks its Kotlin Wallet SDK discontinued and points to the community Kotlin Multiplatform SDK. Cached pages may still list Kotlin. [Wallet overview source](https://github.com/stellar/stellar-docs/blob/898e4713dd3ce3570ee55f89fb4ceaf71dc5fa80/docs/build/apps/wallet/overview.mdx) · [Getting started](https://developers.stellar.org/docs/build/apps/wallet/intro) · [Stellar network operations](https://developers.stellar.org/docs/build/apps/wallet/stellar)

## Anchor workflow

| Standard | What the app builds |
| --- | --- |
| SEP-1 | Retrieve and parse the chosen anchor's `/.well-known/stellar.toml`. Discover supported issuers, assets, signing key and service endpoints. Use the anchor's advertised capability and network configuration. |
| SEP-10 | Request a challenge, validate its server signature, network and intended domains using the SDK, and ask the wallet for the account signature. Exchange the signed challenge at the authentication server for a scoped token. The authentication exchange goes to the server. |
| SEP-24 | Hosted deposit or withdrawal. Read the anchor's capabilities, request its interactive session, open the hosted URL, then track the anchor transaction. The anchor handles the user's interactive information collection. Validate callback origin and confirm final state with the anchor. |
| SEP-6 | Programmatic deposit or withdrawal. Discover the transfer server, read `/info`, collect supported fields when required, and handle pending, needs-more-information, and completed states. SEP-12 manages KYC through the advertised customer endpoint where needed. |
| SEP-38 | Check supported pairs, request an indicative price or a firm quote, and carry the firm quote ID and expiry into an eligible SEP-6/24/31 flow. Set either buy or sell amount as required by the endpoint. |
| SEP-31 | Sender-side integration for cross-border payments between anchors. Use the relevant anchor's onboarding, capabilities and quote support when the app needs this rail. |

For a withdrawal that requires a Stellar transfer, use the specific destination, asset, amount, and memo supplied for that anchor transaction. In-app status comes from the anchor and, where relevant, the on-chain transfer. A popup close or callback alone does not prove settlement. Keep KYC and anchor tokens out of model prompts and contract state. [BasicPay anchor integration](https://developers.stellar.org/docs/build/apps/example-application-tutorial/anchor-integration/index) · [SEP-10](https://developers.stellar.org/docs/build/apps/wallet/sep10) · [SEP-24](https://developers.stellar.org/docs/build/apps/wallet/sep24) · [SEP-6](https://developers.stellar.org/docs/build/apps/wallet/sep6) · [SEP-38](https://developers.stellar.org/docs/build/apps/wallet/sep38)

## Delegated signing and recovery

- SEP-7 uses `web+stellar:` URIs for a specific transaction or a payment request. A wallet can verify the URI's signature against the origin domain's Stellar TOML signing key and still review the intended operation before signing. [SEP-7 guide](https://developers.stellar.org/docs/build/apps/wallet/sep7)
- SEP-30 recovery uses independent recovery signer services and Stellar signer weights and thresholds. Test both recovery quorum and denial with fewer signers before changing active keys. Keep device signing, recovery authentication, and account ownership separate. [SEP-30 guide](https://developers.stellar.org/docs/build/apps/wallet/sep30)
- Account onboarding can be funded by the wallet or by an anchor. Claimable balances and sponsored reserves can improve onboarding when supported by both participants. Design for expired tokens, changed account ownership, unsupported assets, interrupted onboarding and already-completed anchor transactions. [Application design considerations](https://developers.stellar.org/docs/build/apps/application-design-considerations)
