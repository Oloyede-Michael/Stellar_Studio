"use client";

import { useState } from "react";
import Link from "next/link";
import { xdr } from "@stellar/stellar-sdk";
import { useWallet } from "@/context/WalletContext";
import {
  compareXdr, contractAddress, decodeXdr, encodeXdr, horizonEndpoints, queryHorizon, queryRpc,
  removeItem, rpcMethods, savedItems, saveItem, testnetRpc, xdrTypes, type HorizonEndpoint, type RpcMethod, type XdrType,
} from "@/services/stellarTools";
import { Action, Field, Result, useToolTask } from "./ToolControls";

export function XdrTool({ mode }: { mode: "decode" | "encode" | "diff" }) {
  const [type, setType] = useState<XdrType>("TransactionEnvelope");
  const [input, setInput] = useState("");
  const [right, setRight] = useState("");
  const { result, error, running, run } = useToolTask();
  function example() {
    const first = xdr.ScVal.scvU32(7);
    setType("ScVal");
    setInput(mode === "encode" ? JSON.stringify(first.toJson(), null, 2) : first.toXdr("base64"));
    if (mode === "diff") setRight(xdr.ScVal.scvU32(8).toXdr("base64"));
  }
  return <form className="studio-tool-form" onSubmit={(event) => {
    event.preventDefault();
    void run(() => {
      if (mode === "encode") return encodeXdr(type, input);
      if (mode === "diff") return compareXdr(type, input, right);
      return decodeXdr(type, input);
    });
  }}>
    <label className="studio-field">XDR type
      <select className="studio-input" value={type} onChange={(event) => setType(event.target.value as XdrType)}>
        {Object.keys(xdrTypes).map((name) => <option key={name}>{name}</option>)}
      </select>
    </label>
    <Field label={mode === "encode" ? "SEP-51 JSON" : mode === "diff" ? "First XDR" : "Base64 XDR"} value={input} change={setInput} multiline mono maxLength={262144} />
    {mode === "diff" && <Field label="Second XDR" value={right} change={setRight} multiline mono maxLength={262144} />}
    <div className="studio-actions">
      <button className="studio-button studio-primary" disabled={!input.trim() || (mode === "diff" && !right.trim()) || running}>
        {mode === "encode" ? "Encode XDR" : mode === "diff" ? "Compare values" : "Decode XDR"}
      </button>
      <Action run={example}>Load example</Action>
    </div>
    <Result value={result} error={error} busy={running} />
  </form>;
}

export function RpcExplorer() {
  const [method, setMethod] = useState<RpcMethod>("getHealth");
  const [params, setParams] = useState("{}");
  const { result, error, running, run } = useToolTask();
  return <form className="studio-tool-form" onSubmit={(event) => {
    event.preventDefault();
    if (!running) void run(() => queryRpc(method, JSON.parse(params)));
  }}>
    <label className="studio-field">RPC method
      <select className="studio-input" value={method} onChange={(event) => {
        const next = event.target.value as RpcMethod;
        setMethod(next);
        setParams(JSON.stringify(rpcMethods[next].params, null, 2));
      }}>{Object.keys(rpcMethods).map((name) => <option key={name}>{name}</option>)}</select>
    </label>
    <Field label="JSON parameters" value={params} change={setParams} multiline mono maxLength={262144} />
    {["getLedgers", "getTransactions", "getEvents"].includes(method) && <p className="studio-tool-note">Run getLatestLedger first to find a start ledger in the available range.</p>}
    <div className="studio-actions">
      <button className="studio-button studio-primary" disabled={running}>Run RPC request</button>
      <a className="studio-button" href={`https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/${rpcMethods[method].doc}`} target="_blank" rel="noreferrer">Method docs ↗</a>
    </div>
    <Result value={result} error={error} busy={running} title="RPC response" />
  </form>;
}

export function HorizonExplorer() {
  const { walletAddress } = useWallet();
  const [endpoint, setEndpoint] = useState<HorizonEndpoint>("ledgers");
  const [address, setAddress] = useState("");
  const [limit, setLimit] = useState("10");
  const { result, error, running, run } = useToolTask();
  return <form className="studio-tool-form" onSubmit={(event) => {
    event.preventDefault();
    if (!running) void run(() => queryHorizon(endpoint, address, Number(limit)));
  }}>
    <div className="studio-field-grid">
      <label className="studio-field">Horizon endpoint
        <select className="studio-input" value={endpoint} onChange={(event) => setEndpoint(event.target.value as HorizonEndpoint)}>
          {horizonEndpoints.map((name) => <option key={name}>{name}</option>)}
        </select>
      </label>
      {endpoint === "accounts" ? <Field label="Account address" value={address} change={setAddress} placeholder="G…" mono />
        : endpoint !== "fee_stats" && <Field label="Limit (1–50)" value={limit} change={setLimit} maxLength={2} />}
    </div>
    <div className="studio-actions">
      <button className="studio-button studio-primary" disabled={running || (endpoint === "accounts" && !address.trim())}>Query Horizon</button>
      {endpoint === "accounts" && walletAddress && <Action run={() => setAddress(walletAddress)}>Use wallet</Action>}
    </div>
    <Result value={result} error={error} busy={running} title="Horizon response" />
  </form>;
}

export function ContractInspector() {
  const [input, setInput] = useState("");
  const [inspected, setInspected] = useState("");
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState("");
  const { result, error, running, run } = useToolTask();
  return <form className="studio-tool-form" onSubmit={(event) => {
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
  }}>
    <Field label="Contract ID" value={input} change={setInput} placeholder="C…" mono />
    <div className="studio-actions">
      <button className="studio-button studio-primary" disabled={running || !input.trim()}>Read contract methods</button>
      {inspected && <>
        <Action disabled={saved} run={() => {
          try { saveItem({ kind: "Contract", value: inspected }); setSaved(true); }
          catch { setSaveError("Browser storage is unavailable."); }
        }}>{saved ? "Saved" : "Save contract"}</Action>
        <a className="studio-button" href={`https://lab.stellar.org/r/testnet/contract/${inspected}`} target="_blank" rel="noreferrer">Open in Lab ↗</a>
      </>}
    </div>
    {saveError && <p className="studio-alert" role="alert">{saveError}</p>}
    <Result value={result} error={error} busy={running} title="Contract interface" />
  </form>;
}

export function SavedReferences() {
  const [items, setItems] = useState(savedItems);
  const [error, setError] = useState("");
  return <div className="studio-tool-form">
    {items.length ? <ul className="studio-saved-list">
      {items.map(({ kind, value }) => <li key={value}>
        <div><strong>{kind}</strong><div className="break-all font-mono text-xs text-neutral-300">{value}</div></div>
        <div className="studio-actions">
          <a className="studio-button" href={kind === "Contract"
            ? `https://lab.stellar.org/r/testnet/contract/${value}`
            : `https://stellar.expert/explorer/testnet/tx/${value}`} target="_blank" rel="noreferrer">Open ↗</a>
          <Action run={() => {
            try { removeItem(value); setItems(savedItems()); setError(""); }
            catch { setError("Browser storage is unavailable."); }
          }}>Remove</Action>
        </div>
      </li>)}
    </ul> : <p className="studio-tool-note">Save a contract from its inspector or a hash from the transaction review.</p>}
    {error && <p className="studio-alert" role="alert">{error}</p>}
    <Link className="studio-button w-fit" href="/dashboard">Open saved projects</Link>
  </div>;
}
