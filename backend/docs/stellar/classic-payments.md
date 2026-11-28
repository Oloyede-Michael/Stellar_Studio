# Classic payments, assets and BasicPay

Use Stellar's built-in operations for standard payments, account creation, trustlines and path payments. The BasicPay walkthrough is a SvelteKit example for those flows. It covers creating and funding an account, managing contacts, reading balances and past payments, a reusable confirmation modal, adding assets, and previewing and signing transfers. Its PIN-encrypted key store is part of the example. In Studio, use an external browser wallet for keys and signing. Check the companion project's dependency versions before borrowing its flow. The overview pins Stellar Wallets Kit v1 for its constructor API. A new v2 integration needs the v2 initialization API. [BasicPay overview](https://developers.stellar.org/docs/build/apps/example-application-tutorial/overview) · [Account creation](https://developers.stellar.org/docs/build/apps/example-application-tutorial/account-creation) · [Confirmation modal](https://developers.stellar.org/docs/build/apps/example-application-tutorial/confirmation-modal) · [Contacts](https://developers.stellar.org/docs/build/apps/example-application-tutorial/contacts-list)

## Asset and account checks

- Identify a classic issued asset by code **and issuer**, together with the network. A SEP-41 asset contract is a `C…` address used for smart contract transfers. A classic asset issuer is a `G…` address used for the trustline. Obtain both from official network-specific configuration. XLM is native, so it has no issued-asset trustline.
- Verify that an account exists and has enough spendable balance after minimum reserves and fees. Classic `G…` accounts holding issued assets need a trustline, and issuer authorization may apply. For the same underlying classic asset, its SAC updates the classic account's trustline balance. A contract's asset balance uses contract storage.
- On Testnet, fund the account with Friendbot for XLM, add the intended Testnet trustline, and use the issuer's faucet for test tokens where supported. Fee sponsorship and reserve sponsorship cover different costs. Test payment success, absent recipient trustline, insufficient balance or reserve, and sender cancellation. [Manage Trust](https://developers.stellar.org/docs/build/apps/example-application-tutorial/manage-trust) · [Wallet SDK network operations](https://developers.stellar.org/docs/build/apps/wallet/stellar) · [SAC](https://developers.stellar.org/docs/tokens/stellar-asset-contract) · [Circle Testnet faucet](https://faucet.circle.com/)

## Build the right operation

| User intent | Operation and check |
| --- | --- |
| Send a fixed amount of one asset | Use the classic payment operation. Verify destination, asset, amount and memo requirements. Build a fresh transaction and ask the wallet to sign. |
| Fund a new Stellar account | Use account creation with a starting XLM balance that meets current reserves. Use Friendbot for test setup. |
| Choose exactly what to spend | Find a route and use strict send. The send amount is fixed. Set `destMin` to enforce the least the user will accept. |
| Choose exactly what the recipient receives | Find a route and use strict receive. The destination amount is fixed. Set `sendMax` to cap source spending. |

Use precise decimal strings or integer base units for amounts and slippage. Path discovery is a quote, so recheck stale or missing paths and keep on-chain limits even when the quote looks favorable. Use current fee estimates and a user-visible fee bound in place of the tutorial's demonstration fee. The BasicPay querying guide uses Horizon for classic account views, payment history and strict-send or strict-receive paths. Use RPC for Soroban preparation and recent transaction status. [Payment](https://developers.stellar.org/docs/build/apps/example-application-tutorial/payment) · [Path payment](https://developers.stellar.org/docs/build/apps/example-application-tutorial/path-payment) · [Querying data](https://developers.stellar.org/docs/build/apps/example-application-tutorial/querying-data)

For native iOS, SwiftBasicPay shows the Swift Wallet SDK and Stellar iOS SDK for key management, signing, trustlines, transfers, path payments, and SEP-6/24 anchor flows. Follow the relevant native guide if the generated app targets iOS. [Swift payment app](https://developers.stellar.org/docs/build/apps/swift-payment-app)
