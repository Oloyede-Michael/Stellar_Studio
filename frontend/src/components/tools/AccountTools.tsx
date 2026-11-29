"use client";

import { useState } from "react";
import { Keypair } from "@stellar/stellar-sdk";
import { useWallet } from "@/context/WalletContext";
import {
  classicAddress,
  createMuxed,
  parseMuxed,
  queryHorizon,
  testnetRpc,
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

export function AccountTools({
  tool,
}: {
  tool: "account" | "fund" | "keypair" | "muxed";
}) {
  const { walletAddress } = useWallet();
  const [address, setAddress] = useState("");
  const [muxedInput, setMuxedInput] = useState("");
  const [id, setId] = useState("1");
  const [keys, setKeys] = useState<{ address: string; secret: string } | null>(null);
  const [reveal, setReveal] = useState(false);
  const { result, error, running, run } = useToolTask();

  if (tool === "keypair")
    return (
      <div className={toolForm}>
        <p className={toolNote}>
          The secret stays in this tool until you leave the page. Keep test keys
          separate from accounts with real funds.
        </p>
        <div className={actions}>
          <Action
            primary
            run={() => {
              const pair = Keypair.random();
              setReveal(false);
              setKeys({ address: pair.publicKey(), secret: pair.secret() });
            }}
          >
            Generate test keypair
          </Action>
        </div>
        {keys && (
          <>
            <Field label="Test public key" value={keys.address} readOnly mono />
            <div className={actions}>
              <Action run={() => setReveal(!reveal)}>
                {reveal ? "Hide secret" : "Show secret"}
              </Action>
              <Action
                run={() => {
                  setKeys(null);
                  setReveal(false);
                }}
              >
                Clear keypair
              </Action>
            </div>
            {reveal && (
              <Field label="Test secret key" value={keys.secret} readOnly mono />
            )}
          </>
        )}
      </div>
    );

  if (tool === "muxed")
    return (
      <div className={toolForm}>
        <div className={fieldGrid}>
          <Field
            label="Base account"
            value={address}
            change={setAddress}
            placeholder="G…"
            mono
          />
          <Field
            label="Muxed ID"
            value={id}
            change={setId}
            maxLength={20}
          />
        </div>
        <div className={actions}>
          <Action
            primary
            disabled={!address || running}
            run={() => run(() => createMuxed(address, id))}
          >
            Create M-address
          </Action>
          {walletAddress && (
            <Action run={() => setAddress(walletAddress)}>Use wallet</Action>
          )}
        </div>
        <Field
          label="Existing M-address"
          value={muxedInput}
          change={setMuxedInput}
          placeholder="M…"
          mono
        />
        <div className={actions}>
          <Action
            disabled={!muxedInput || running}
            run={() => run(() => parseMuxed(muxedInput))}
          >
            Parse M-address
          </Action>
        </div>
        <Result value={result} error={error} busy={running} />
      </div>
    );

  return (
    <form
      className={toolForm}
      onSubmit={(event) => {
        event.preventDefault();
        if (running) return;
        void run(async () => {
          const account = classicAddress(address);
          if (tool === "account") return queryHorizon("accounts", account);
          await testnetRpc.requestAirdrop(account);
          return { message: "Friendbot returned a funded account.", address: account };
        });
      }}
    >
      <Field
        label="Account address"
        value={address}
        change={setAddress}
        placeholder="G…"
        mono
      />
      <div className={actions}>
        <button
          className={btnPrimary}
          disabled={!address.trim() || running}
        >
          {tool === "fund" ? "Request test XLM" : "Look up account"}
        </button>
        {walletAddress && (
          <Action run={() => setAddress(walletAddress)}>Use wallet</Action>
        )}
      </div>
      <Result value={result} error={error} busy={running} />
    </form>
  );
}
