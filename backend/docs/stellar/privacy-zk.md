# Stellar privacy and zero-knowledge proofs

Ordinary Stellar transaction records and contract state are public. Pick the privacy property explicitly before designing the app. Keep sensitive inputs and witness data off the public ledger and out of logs and model prompts. [Privacy on Stellar](https://developers.stellar.org/docs/build/apps/privacy)

| Building block | Intended use and current status in the reviewed docs |
| --- | --- |
| Stellar Private Payments (SPP) | Nethermind's shielded pool hides counterparties and transfer amounts for transfers inside the pool. Deposits and withdrawals remain public. The design uses an association-set provider, key registry, and client-side proof generation. The reviewed implementation is an unaudited Testnet developer preview. |
| Confidential Tokens | The design aims to hide balances and amounts while leaving addresses visible. OpenZeppelin v0.8.0 was audited for specific code and circuits, but its reviewed verifier accepts non-zero-knowledge UltraHonk proofs. The provider does not guarantee amount or balance privacy in that configuration. Check the actual verifier and current release before making privacy claims. |
| On-chain proof verification | Choose the verifier compatible with the exact proof format and public inputs. The docs link RISC Zero/Groth16 and Noir/Barretenberg UltraHonk verifier implementations. Verification alone proves a statement and says nothing about what a public input discloses. |

## Protocol primitives and test obligations

- Protocol 25 added BN254 point operations and pairing checks (CAP-74) and Poseidon/Poseidon2 permutations (CAP-75). Protocol 26 added BN254 multi-scalar multiplication and scalar field operations (CAP-80). The privacy overview also maps BLS12-381 to CAP-59.
- In the Rust SDK, the Poseidon permutation methods use `CryptoHazmat` with the `hazmat-crypto` feature enabled. A permutation is one part of a hash construction. Use a reviewed implementation with the same field, round parameters and encoding as the proving circuit.
- The contract runner has a fixed dependency set. A feature or verifier dependency outside that set needs an updated toolchain image. In a complete proof flow, test known valid and invalid proofs, mismatched public inputs, replay or duplicate-nullifier behavior when relevant, and worst-case verification resources. [ZK Proofs on Stellar](https://developers.stellar.org/docs/build/apps/zk) · [SPP developer preview](https://stellar.org/blog/developers/developer-preview-stellar-private-payments)
