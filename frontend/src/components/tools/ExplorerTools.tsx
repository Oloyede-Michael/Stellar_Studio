"use client";

import { useState } from "react";
import Link from "next/link";
import { xdr } from "@stellar/stellar-sdk";
import { useWallet } from "@/context/WalletContext";
import {
  compareXdr,
  contractAddress,
  decodeXdr,
  encodeXdr,
  horizonEndpoints,
  queryHorizon,
  queryRpc,
  removeItem,
  rpcMethods,
  savedItems,
  saveItem,
  testnetRpc,
  xdrTypes,
  type HorizonEndpoint,
  type RpcMethod,
  type XdrType,
} from "@/services/stellarTools";
import { Button } from "@/components/ui/button";
import { inputVariants } from "@/components/ui/input";
import {
  Action,
  Alert,
  Field,
  FieldGrid,
  Result,
  ToolActions,
  ToolForm,
  ToolNote,
  useToolTask,
} from "./ToolControls";

export function XdrTool({ mode }: { mode: "decode" | "encode" | "diff" }) {
  const [type, setType] = useState<XdrType>("TransactionEnvelope");
  const [input, setInput] = useState("");
  const [right, setRight] = useState("");
  const { result, error, running, run } = useToolTask();

  function example() {
    const first = xdr.ScVal.scvU32(7);
    setType("ScVal");
    setInput(
      mode === "encode"
        ? JSON.stringify(first.toJson(), null, 2)
        : first.toXdr("base64"),
    );
    if (mode === "diff") setRight(xdr.ScVal.scvU32(8).toXdr("base64"));
  }

  return (
    <ToolForm
      as="form"
      onSubmit={(event) => {
        event.preventDefault();
        void run(() => {
          if (mode === "encode") return encodeXdr(type, input);
          if (mode === "diff") return compareXdr(type, input, right);
          return decodeXdr(type, input);
        });
      }}
    >
      <label className="grid content-start gap-1.25 text-[13px] text-[#deebea]">
        XDR type
        <select
          className={inputVariants()}
          value={type}
          onChange={(event) => setType(event.target.value as XdrType)}
        >
          {Object.keys(xdrTypes).map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </label>
      <Field
        label={
          mode === "encode"
            ? "SEP-51 JSON"
            : mode === "diff"
              ? "First XDR"
              : "Base64 XDR"
        }
        value={input}
        change={setInput}
        multiline
        mono
        maxLength={262144}
      />
      {mode === "diff" && (
        <Field
          label="Second XDR"
          value={right}
          change={setRight}
          multiline
          mono
          maxLength={262144}
        />
      )}
      <ToolActions>
        <Button
          variant="primary"
          disabled={
            !input.trim() || (mode === "diff" && !right.trim()) || running
          }
        >
          {mode === "encode"
            ? "Encode XDR"
            : mode === "diff"
              ? "Compare values"
              : "Decode XDR"}
        </Button>
        <Action run={example}>Load example</Action>
      </ToolActions>
      <Result value={result} error={error} busy={running} />
    </ToolForm>
  );
}

export function RpcExplorer() {
  const [method, setMethod] = useState<RpcMethod>("getHealth");
  const [params, setParams] = useState("{}");
  const { result, error, running, run } = useToolTask();

  return (
    <ToolForm
      as="form"
      onSubmit={(event) => {
        event.preventDefault();
        if (!running) void run(() => queryRpc(method, JSON.parse(params)));
      }}
    >
      <label className="grid content-start gap-1.25 text-[13px] text-[#deebea]">
        RPC method
        <select
          className={inputVariants()}
          value={method}
          onChange={(event) => {
            const next = event.target.value as RpcMethod;
            setMethod(next);
            setParams(JSON.stringify(rpcMethods[next].params, null, 2));
          }}
        >
          {Object.keys(rpcMethods).map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </label>
      <Field
        label="JSON parameters"
        value={params}
        change={setParams}
        multiline
        mono
        maxLength={262144}
      />
      {["getLedgers", "getTransactions", "getEvents"].includes(method) && (
        <ToolNote>
          Run getLatestLedger first to find a start ledger in the available
          range.
        </ToolNote>
      )}
      <ToolActions>
        <Button variant="primary" disabled={running}>
          Run RPC request
        </Button>
        <Button asChild>
          <a
            href={`https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/${rpcMethods[method].doc}`}
            target="_blank"
            rel="noreferrer"
          >
            Method docs ↗
          </a>
        </Button>
      </ToolActions>
      <Result
        value={result}
        error={error}
        busy={running}
        title="RPC response"
      />
    </ToolForm>
  );
}

export function HorizonExplorer() {
  const { walletAddress } = useWallet();
  const [endpoint, setEndpoint] = useState<HorizonEndpoint>("ledgers");
  const [address, setAddress] = useState("");
  const [limit, setLimit] = useState("10");
  const { result, error, running, run } = useToolTask();

  return (
    <ToolForm
      as="form"
      onSubmit={(event) => {
        event.preventDefault();
        if (!running)
          void run(() => queryHorizon(endpoint, address, Number(limit)));
      }}
    >
      <FieldGrid>
        <label className="grid content-start gap-1.25 text-[13px] text-[#deebea]">
          Horizon endpoint
          <select
            className={inputVariants()}
            value={endpoint}
            onChange={(event) =>
              setEndpoint(event.target.value as HorizonEndpoint)
            }
          >
            {horizonEndpoints.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        {endpoint === "accounts" ? (
          <Field
            label="Account address"
            value={address}
            change={setAddress}
            placeholder="G…"
            mono
          />
        ) : (
          endpoint !== "fee_stats" && (
            <Field
              label="Limit (1–50)"
              value={limit}
              change={setLimit}
              maxLength={2}
            />
          )
        )}
      </FieldGrid>
      <ToolActions>
        <Button
          variant="primary"
          disabled={running || (endpoint === "accounts" && !address.trim())}
        >
          Query Horizon
        </Button>
        {endpoint === "accounts" && walletAddress && (
          <Action run={() => setAddress(walletAddress)}>Use wallet</Action>
        )}
      </ToolActions>
      <Result
        value={result}
        error={error}
        busy={running}
        title="Horizon response"
      />
    </ToolForm>
  );
}

export function ContractInspector() {
  const [input, setInput] = useState("");
  const [inspected, setInspected] = useState("");
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState("");
  const { result, error, running, run } = useToolTask();

  return (
    <ToolForm
      as="form"
      onSubmit={(event) => {
        event.preventDefault();
        if (running) return;
        setInspected("");
        setSaved(false);
        setSaveError("");
        void run(async () => {
          const address = contractAddress(input);
          const methods = await testnetRpc.getContractMethods(address);
          setInspected(address);
          return { address, methods };
        });
      }}
    >
      <Field
        label="Contract ID"
        value={input}
        change={setInput}
        placeholder="C…"
        mono
      />
      <ToolActions>
        <Button variant="primary" disabled={running || !input.trim()}>
          Read contract methods
        </Button>
        {inspected && (
          <>
            <Action
              disabled={saved}
              run={() => {
                try {
                  saveItem({ kind: "Contract", value: inspected });
                  setSaved(true);
                } catch {
                  setSaveError("Browser storage is unavailable.");
                }
              }}
            >
              {saved ? "Saved" : "Save contract"}
            </Action>
            <Button asChild>
              <a
                href={`https://lab.stellar.org/r/testnet/contract/${inspected}`}
                target="_blank"
                rel="noreferrer"
              >
                Open in Lab ↗
              </a>
            </Button>
          </>
        )}
      </ToolActions>
      {saveError && <Alert>{saveError}</Alert>}
      <Result
        value={result}
        error={error}
        busy={running}
        title="Contract interface"
      />
    </ToolForm>
  );
}

export function SavedReferences() {
  const [items, setItems] = useState(savedItems);
  const [error, setError] = useState("");

  return (
    <ToolForm>
      {items.length ? (
        <ul className="grid gap-2.5">
          {items.map(({ kind, value }) => (
            <li
              key={value}
              className="flex justify-between flex-wrap gap-2 border-b border-[#2a3636] py-2.25"
            >
              <div>
                <strong>{kind}</strong>
                <div className="break-all font-mono text-xs text-neutral-300">
                  {value}
                </div>
              </div>
              <ToolActions>
                <Button asChild>
                  <a
                    href={
                      kind === "Contract"
                        ? `https://lab.stellar.org/r/testnet/contract/${value}`
                        : `https://stellar.expert/explorer/testnet/tx/${value}`
                    }
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open ↗
                  </a>
                </Button>
                <Action
                  run={() => {
                    try {
                      removeItem(value);
                      setItems(savedItems());
                      setError("");
                    } catch {
                      setError("Browser storage is unavailable.");
                    }
                  }}
                >
                  Remove
                </Action>
              </ToolActions>
            </li>
          ))}
        </ul>
      ) : (
        <ToolNote>
          Save a contract from its inspector or a hash from the transaction
          review.
        </ToolNote>
      )}
      {error && <Alert>{error}</Alert>}
      <Button asChild className="w-fit">
        <Link href="/dashboard">Open saved projects</Link>
      </Button>
    </ToolForm>
  );
}
