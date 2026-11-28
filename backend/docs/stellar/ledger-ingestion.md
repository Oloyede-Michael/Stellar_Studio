# Ledger queries and data ingestion

Pick data infrastructure by access pattern. Use Stellar RPC for simulation, current ledger entries, transaction confirmation and recent contract events. RPC history is bounded. Use a persisted event index, an indexing provider, or a Composable Data Platform pipeline when the app needs durable history, historical backfill or custom aggregation. BasicPay uses Horizon for classic account queries and path discovery. Pin the provider endpoints and check each one's retention and limits. [Stellar RPC](https://developers.stellar.org/docs/data/apis/rpc) · [BasicPay querying guide](https://developers.stellar.org/docs/build/apps/example-application-tutorial/querying-data)

## CDP example

1. **Export ledger metadata.** Galexie writes ledger close metadata to a configured datastore. Configure the intended network and range. For a bounded historical export pick start and end ledgers. A continuous exporter follows new ledgers.
2. **Consume and transform.** The Go SDK's `ingest`, `xdr` and datastore packages read and decode ledger metadata. The sample transforms classic payment operations into a smaller record. A contract transfer indexer should extract the intended transaction events and check their contract and token identity.
3. **Deliver the derived data.** The sample sends payment records from Go over ZeroMQ to a Python subscriber. A production integration can instead write to a durable store or queue. Advance a checkpoint only after records and progress are durably written. Key records by the network, ledger and stable event or operation identity when applicable. Use idempotent writes so retries and backfills do not duplicate results.

Test one known ledger range, then simulate an interrupted run and verify that the index resumes without gaps or duplicate events. Keep networking and indexer credentials in an application service outside the isolated contract builder. [Ingestion overview](https://developers.stellar.org/docs/build/apps/ingest-sdk/overview) · [Go and Python sample](https://developers.stellar.org/docs/build/apps/ingest-sdk/ingestion-pipeline-code)
