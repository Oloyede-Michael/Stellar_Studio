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
import { Action, Field, Result, useToolTask } from "./ToolControls";

/* ─── Shared class strings ──────────────────────────────────────────────── */
const toolForm =
  "grid gap-[14px] p-[18px] border border-[#302739] rounded-xl bg-[#110e17] max-w-[875px]";
const toolNote = "text-[#bcadc8] text-[13px] leading-[1.55]";
const actions = "flex flex-wrap gap-[7px]";
const btn =
  "min-h-[34px] inline-flex items-center justify-center gap-[7px] px-[11px] py-[6px] border border-[#3b3346] rounded-lg bg-[#191520] text-[13px] font-[550] cursor-pointer hover:border-[#a58acb] disabled:cursor-default disabled:opacity-55";
const btnPrimary =
  "min-h-[34px] inline-flex items-center justify-center gap-[7px] px-[11px] py-[6px] border border-[#dfccff] rounded-lg bg-[#dfccff] text-[#201334] text-[13px] font-[550] cursor-pointer disabled:cursor-default disabled:opacity-55";
const fieldGrid =
  "grid [grid-template-columns:repeat(auto-fit,minmax(208px,1fr))] gap-[10px]";
const inputCls =
  "py-[8px] px-[9px] border border-[#3b3048] rounded-lg bg-[#0e0b14] text-[#f1edf7] text-[13px]";
const alert =
  "border border-[#633449] bg-[#211323] rounded-lg p-[10px] text-[#ffd1e1] text-[13px]";
const savedList = "grid gap-[10px]";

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
    <form
      className={toolForm}
      onSubmit={(event) => {
        event.preventDefault();
        void run(() => {
          if (mode === "encode") return encodeXdr(type, input);
          if (mode === "diff") return compareXdr(type, input, right);
          return decodeXdr(type, input);
        });
      }}
    >
      {/* studio-field */}
      <label className="grid content-start gap-[5px] text-[13px] text-[#e5dced]">
        XDR type
        <select
          className={inputCls}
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
          mode === "encode" ? "SEP-51 JSON" : mode === "diff" ? "First XDR" : "Base64 XDR"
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
      <div className={actions}>
        <button
          className={btnPrimary}
          disabled={
            !input.trim() ||
            (mode === "diff" && !right.trim()) ||
            running
          }
        >
          {mode === "encode"
            ? "Encode XDR"
            : mode === "diff"
              ? "Compare values"
              : "Decode XDR"}
        </button>
        <Action run={example}>Load example</Action>
      </div>
      <Result value={result} error={error} busy={running} />
    </form>
  );
}

export function RpcExplorer() {
  const [method, setMethod] = useState<RpcMethod>("getHealth");
  const [params, setParams] = useState("{}");
  const { result, error, running, run } = useToolTask();

  return (
    <form
      className={toolForm}
      onSubmit={(event) => {
        event.preventDefault();
        if (!running) void run(() => queryRpc(method, JSON.parse(params)));
      }}
    >
      <label className="grid content-start gap-[5px] text-[13px] text-[#e5dced]">
        RPC method
        <select
          className={inputCls}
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
        <p className={toolNote}>
          Run getLatestLedger first to find a start ledger in the available range.
        </p>
      )}
      <div className={actions}>
        <button className={btnPrimary} disabled={running}>
          Run RPC request
        </button>
        <a
          className={btn}
          href={`https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/${rpcMethods[method].doc}`}
          target="_blank"
          rel="noreferrer"
        >
          Method docs ↗
        </a>
      </div>
      <Result value={result} error={error} busy={running} title="RPC response" />
    </form>
  );
}

export function HorizonExplorer() {
  const { walletAddress } = useWallet();
  const [endpoint, setEndpoint] = useState<HorizonEndpoint>("ledgers");
  const [address, setAddress] = useState("");
  const [limit, setLimit] = useState("10");
  const { result, error, running, run } = useToolTask();

  return (
    <form
      className={toolForm}
      onSubmit={(event) => {
        event.preventDefault();
        if (!running)
          void run(() => queryHorizon(endpoint, address, Number(limit)));
      }}
    >
      <div className={fieldGrid}>
        <label className="grid content-start gap-[5px] text-[13px] text-[#e5dced]">
          Horizon endpoint
          <select
            className={inputCls}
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
      </div>
      <div className={actions}>
        <button
          className={btnPrimary}
          disabled={running || (endpoint === "accounts" && !address.trim())}
        >
          Query Horizon
        </button>
        {endpoint === "accounts" && walletAddress && (
          <Action run={() => setAddress(walletAddress)}>Use wallet</Action>
        )}
      </div>
      <Result
        value={result}
        error={error}
        busy={running}
        title="Horizon response"
      />
    </form>
  );
}

export function ContractInspector() {
  const [input, setInput] = useState("");
  const [inspected, setInspected] = useState("");
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState("");
  const { result, error, running, run } = useToolTask();

  return (
    <form
      className={toolForm}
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
      <Field label="Contract ID" value={input} change={setInput} placeholder="C…" mono />
      <div className={actions}>
        <button
          className={btnPrimary}
          disabled={running || !input.trim()}
        >
          Read contract methods
        </button>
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
            <a
              className={btn}
              href={`https://lab.stellar.org/r/testnet/contract/${inspected}`}
              target="_blank"
              rel="noreferrer"
            >
              Open in Lab ↗
            </a>
          </>
        )}
      </div>
      {saveError && (
        <p className={alert} role="alert">
          {saveError}
        </p>
      )}
      <Result
        value={result}
        error={error}
        busy={running}
        title="Contract interface"
      />
    </form>
  );
}

export function SavedReferences() {
  const [items, setItems] = useState(savedItems);
  const [error, setError] = useState("");

  return (
    <div className={toolForm}>
      {items.length ? (
        /* studio-saved-list */
        <ul className={savedList}>
          {items.map(({ kind, value }) => (
            <li
              key={value}
              className="flex justify-between flex-wrap gap-[8px] border-b border-[#302739] py-[9px]"
            >
              <div>
                <strong>{kind}</strong>
                <div className="break-all font-mono text-xs text-neutral-300">
                  {value}
                </div>
              </div>
              <div className={actions}>
                <a
                  className={btn}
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
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className={toolNote}>
          Save a contract from its inspector or a hash from the transaction review.
        </p>
      )}
      {error && (
        <p className={alert} role="alert">
          {error}
        </p>
      )}
      <Link className={`${btn} w-fit`} href="/dashboard">
        Open saved projects
      </Link>
    </div>
  );
}
