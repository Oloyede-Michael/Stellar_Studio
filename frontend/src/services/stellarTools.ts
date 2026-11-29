import {
  Account,
  Asset,
  BASE_FEE,
  FeeBumpTransaction,
  Memo,
  MuxedAccount,
  Networks,
  Operation,
  rpc,
  StrKey,
  Transaction,
  TransactionBuilder,
  xdr,
} from "@stellar/stellar-sdk";

export const TESTNET_RPC_URL = "https://soroban-testnet.stellar.org";
const HORIZON_URL = "https://horizon-testnet.stellar.org";
export const testnetRpc = new rpc.Server(TESTNET_RPC_URL);

export const xdrTypes = {
  TransactionEnvelope: xdr.TransactionEnvelope,
  TransactionResult: xdr.TransactionResult,
  TransactionMeta: xdr.TransactionMeta,
  SorobanAuthorizationEntry: xdr.SorobanAuthorizationEntry,
  LedgerKey: xdr.LedgerKey,
  LedgerEntry: xdr.LedgerEntry,
  ScVal: xdr.ScVal,
  ContractEvent: xdr.ContractEvent,
};
export type XdrType = keyof typeof xdrTypes;
type XdrCodec = {
  fromXdr(value: string, format: "base64"): { toJson(): unknown };
  fromJson(value: Parameters<typeof xdr.ScVal.fromJson>[0]): {
    toXdr(format: "base64"): string;
  };
};

export function decodeXdr(type: XdrType, input: string): unknown {
  const codec: XdrCodec = xdrTypes[type];
  return codec.fromXdr(input.trim(), "base64").toJson();
}

export function encodeXdr(type: XdrType, input: string): string {
  const codec: XdrCodec = xdrTypes[type];
  return codec.fromJson(JSON.parse(input)).toXdr("base64");
}

export function compareXdr(type: XdrType, left: string, right: string) {
  const changes: { path: string; before: unknown; after: unknown }[] = [];
  let count = 0;
  function walk(path: string, before: unknown, after: unknown) {
    if (Object.is(before, after)) return;
    if (
      before &&
      after &&
      typeof before === "object" &&
      typeof after === "object" &&
      Array.isArray(before) === Array.isArray(after)
    ) {
      const a = before as Record<string, unknown>;
      const b = after as Record<string, unknown>;
      for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
        walk(
          `${path}/${key.replace(/~/g, "~0").replace(/\//g, "~1")}`,
          a[key],
          b[key],
        );
      }
      return;
    }
    count += 1;
    if (changes.length < 200)
      changes.push({
        path: path || "/",
        before: before ?? (before === null ? null : "(absent)"),
        after: after ?? (after === null ? null : "(absent)"),
      });
  }
  walk("", decodeXdr(type, left), decodeXdr(type, right));
  return { differences: count, changes };
}

export function classicAddress(value: string) {
  const address = value.trim();
  if (!StrKey.isValidEd25519PublicKey(address))
    throw new Error("Enter a valid G-address.");
  return address;
}

export function contractAddress(value: string) {
  const address = value.trim();
  if (!StrKey.isValidContract(address))
    throw new Error("Enter a valid C-address.");
  return address;
}

export function createMuxed(value: string, id: string) {
  if (!/^\d{1,20}$/.test(id) || BigInt(id) > BigInt("18446744073709551615")) {
    throw new Error("Use a decimal unsigned 64-bit ID.");
  }
  return new MuxedAccount(
    new Account(classicAddress(value), "0"),
    id,
  ).accountId();
}

export function parseMuxed(value: string) {
  if (!StrKey.isValidMed25519PublicKey(value.trim()))
    throw new Error("Enter a valid M-address.");
  const account = MuxedAccount.fromAddress(value.trim(), "0");
  return {
    address: account.accountId(),
    baseAccount: account.baseAccount().accountId(),
    id: account.id(),
  };
}

export const rpcMethods = {
  getHealth: { params: {}, doc: "getHealth" },
  getFeeStats: { params: {}, doc: "getFeeStats" },
  getLatestLedger: { params: {}, doc: "getLatestLedger" },
  getNetwork: { params: {}, doc: "getNetwork" },
  getVersionInfo: { params: {}, doc: "getVersionInfo" },
  getTransaction: { params: { hash: "" }, doc: "getTransaction" },
  getTransactions: {
    params: { startLedger: 0, pagination: { limit: 5 } },
    doc: "getTransactions",
  },
  getLedgers: {
    params: { startLedger: 0, pagination: { limit: 5 } },
    doc: "getLedgers",
  },
  getLedgerEntries: { params: { keys: [] }, doc: "getLedgerEntries" },
  getEvents: {
    params: { startLedger: 0, filters: [], pagination: { limit: 5 } },
    doc: "getEvents",
  },
  simulateTransaction: {
    params: { transaction: "" },
    doc: "simulateTransaction",
  },
};
export type RpcMethod = keyof typeof rpcMethods;

export async function queryRpc(method: RpcMethod, params: unknown) {
  if (
    !Object.hasOwn(rpcMethods, method) ||
    !params ||
    typeof params !== "object" ||
    Array.isArray(params)
  ) {
    throw new Error("Select a supported method and supply a JSON object.");
  }
  const response = await fetch(TESTNET_RPC_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(20_000),
    credentials: "omit",
  });
  if (!response.ok)
    throw new Error(`Stellar RPC returned HTTP ${response.status}.`);
  return response.json();
}

export const horizonEndpoints = [
  "ledgers",
  "fee_stats",
  "assets",
  "transactions",
  "payments",
  "operations",
  "effects",
  "liquidity_pools",
  "accounts",
] as const;
export type HorizonEndpoint = (typeof horizonEndpoints)[number];

export async function queryHorizon(
  endpoint: HorizonEndpoint,
  account = "",
  limit = 10,
) {
  if (!horizonEndpoints.includes(endpoint))
    throw new Error("Select a supported Horizon endpoint.");
  const path =
    endpoint === "accounts" ? `accounts/${classicAddress(account)}` : endpoint;
  const endpointUrl = new URL(`${HORIZON_URL}/${path}`);
  if (endpoint !== "accounts" && endpoint !== "fee_stats") {
    endpointUrl.searchParams.set(
      "limit",
      String(Math.min(50, Math.max(1, limit || 10))),
    );
    if (endpoint !== "assets") endpointUrl.searchParams.set("order", "desc");
  }
  const response = await fetch(endpointUrl, {
    signal: AbortSignal.timeout(20_000),
    credentials: "omit",
  });
  if (response.status === 404 && endpoint === "accounts")
    throw new Error("That account was not found on Testnet.");
  if (!response.ok)
    throw new Error(`Horizon returned HTTP ${response.status}.`);
  return response.json();
}

export type Envelope = Transaction | FeeBumpTransaction;
export function importTransaction(input: string): Envelope {
  return TransactionBuilder.fromXdr(input.trim(), Networks.TESTNET);
}
export function signerFor(tx: Envelope) {
  const address = tx instanceof FeeBumpTransaction ? tx.feeSource : tx.source;
  return address.startsWith("M") ? parseMuxed(address).baseAccount : address;
}
export function hex(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

export type PaymentInput = {
  source: string;
  destination: string;
  amount: string;
  assetCode: string;
  issuer: string;
  memo: string;
};
export async function buildPayment(input: PaymentInput, changeTrust: boolean) {
  const source = classicAddress(input.source);
  const code = input.assetCode.trim();
  const asset =
    input.issuer.trim() || changeTrust
      ? new Asset(code, classicAddress(input.issuer))
      : Asset.native();
  if (asset.isNative() && code && code !== "XLM")
    throw new Error("Enter the issuer address for an issued asset.");
  if (
    !/^\d{1,12}(?:\.\d{1,7})?$/.test(input.amount.trim()) ||
    (!changeTrust && Number(input.amount) <= 0)
  ) {
    throw new Error(
      "Use a valid amount with up to seven decimal places. Payments must be greater than zero.",
    );
  }
  const destination = input.destination.trim();
  if (
    !changeTrust &&
    !StrKey.isValidEd25519PublicKey(destination) &&
    !StrKey.isValidMed25519PublicKey(destination)
  ) {
    throw new Error("Enter a valid G-address or M-address as the recipient.");
  }
  const account = await testnetRpc.getAccount(source);
  const builder = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(
      changeTrust
        ? Operation.changeTrust({ asset, limit: input.amount.trim() })
        : Operation.payment({
            destination,
            asset,
            amount: input.amount.trim(),
          }),
    )
    .setTimeout(300);
  if (input.memo.trim()) builder.addMemo(Memo.text(input.memo.trim()));
  return builder.build();
}

export function wrapFeeBump(tx: Envelope, source: string, fee: string) {
  if (tx instanceof FeeBumpTransaction || !tx.signatures.length) {
    throw new Error(
      "Import a signed inner transaction before building a fee bump.",
    );
  }
  if (!/^\d{1,9}$/.test(fee) || Number(fee) < Number(BASE_FEE))
    throw new Error("Enter a base fee of at least 100 stroops.");
  return TransactionBuilder.buildFeeBumpTransaction(
    classicAddress(source),
    fee,
    tx,
    Networks.TESTNET,
  );
}

export type SavedItem = { kind: "Transaction" | "Contract"; value: string };
const SAVED_KEY = "stella-testnet-references";
export function savedItems(): SavedItem[] {
  try {
    const rows = JSON.parse(localStorage.getItem(SAVED_KEY) || "[]");
    if (!Array.isArray(rows)) return [];
    return rows.filter(
      (row: SavedItem | null) =>
        row &&
        ((row.kind === "Transaction" &&
          typeof row.value === "string" &&
          /^[0-9a-f]{64}$/.test(row.value)) ||
          (row.kind === "Contract" &&
            typeof row.value === "string" &&
            StrKey.isValidContract(row.value))),
    );
  } catch {
    return [];
  }
}
export function saveItem(item: SavedItem) {
  localStorage.setItem(
    SAVED_KEY,
    JSON.stringify(
      [item, ...savedItems().filter((row) => row.value !== item.value)].slice(
        0,
        50,
      ),
    ),
  );
}
export function removeItem(value: string) {
  localStorage.setItem(
    SAVED_KEY,
    JSON.stringify(savedItems().filter((item) => item.value !== value)),
  );
}
