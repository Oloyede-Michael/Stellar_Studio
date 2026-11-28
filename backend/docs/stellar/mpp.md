# Machine Payments Protocol on Stellar

Use MPP Charge for individual HTTP payments with direct Stellar settlement. Use MPP Session for many requests backed by one prefunded channel. The library is `@stellar/mpp` with `mppx` and the Stellar JavaScript SDK. These are separate protocols from x402, with different challenge and credential formats. The Studio builder may generate MPP app code while signing belongs to the approved wallet or configured payment service. [MPP overview](https://developers.stellar.org/docs/build/agentic-payments/mpp)

## Charge

Use `stellar.charge` from the `@stellar/mpp/charge/server` and `@stellar/mpp/charge/client` entry points through the corresponding `mppx` server/client. The server config binds recipient, asset SAC, amount, network, and a replay-protection store. The documented in-memory store suits the single-process example. Use a production-compatible shared durable store for multiple workers.

| Mode | Who signs and submits |
| --- | --- |
| Pull, customer pays fees | The client signs the transaction envelope and returns it as a credential. The service verifies the expected SAC transfer and broadcasts. |
| Pull, sponsored | The client signs the transfer authorization entries. The server rebuilds the envelope with its configured `feePayer.envelopeSigner` and may use a fee-bump signer. |
| Push | The client submits the transfer, then presents a `signedHash` credential. The signature binds the challenge ID and transaction hash to the account funding the transfer. Verify that account and the actual successful transfer. |

The charge tutorial is the more specific reference for the default pull flow. The overview describes auth-entry signing for pull in general, which is how the sponsored variant works. Keep classic USDC trustlines and XLM fee or reserve requirements aligned with the chosen mode. Test replay rejection, wrong amount or destination, a mismatched push credential, and the sponsor's authorization boundary. [MPP Charge Guide](https://developers.stellar.org/docs/build/agentic-payments/mpp/charge-guide)

## Session

1. Deploy and fund a one-way channel with the chosen deposit asset, funder, recipient and Ed25519 commitment key as specified by the channel SDK and contract. The old MPP `open` action was removed. Setup uses a signed on-chain deployment transaction. Select the asset before fixing the session price because commitments use the deposited asset.
2. Use the documented `@stellar/mpp/channel/server` and `@stellar/mpp/channel/client` entry points. The client signs a cumulative amount for the requested channel off-chain. The service verifies the commitment signature and channel state and tracks the highest accepted amount and its signature. Use atomic storage updates so concurrent or duplicate requests cannot move the accepted amount backward or reuse payment.
3. Settle by closing with the highest verified commitment and signature. Confirm the close transaction and settle the accepted amount to the recipient. The remaining funded balance returns to the funder according to the channel's rules. Plan key handling, funding caps, expiry, recovery and close authority before using channels.

Test underfunding, a wrong channel or asset, a repeated or lower-value voucher, concurrent requests, restart recovery, and ledger-confirmed close. An accepted voucher is an off-chain commitment. The channel close is the on-chain settlement. [MPP Session Guide](https://developers.stellar.org/docs/build/agentic-payments/mpp/channel-guide) · [Stellar MPP SDK](https://github.com/stellar/stellar-mpp-sdk)
