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
import { Button } from "@/components/ui/button";
import {
  Action,
  Field,
  FieldGrid,
  Result,
  ToolActions,
  ToolForm,
  ToolNote,
  useToolTask,
} from "./ToolControls";

export function AccountTools({
  tool,
}: {
  tool: "account" | "fund" | "keypair" | "muxed";
}) {
  const { walletAddress } = useWallet();
  const [address, setAddress] = useState("");
  const [muxedInput, setMuxedInput] = useState("");
  const [id, setId] = useState("1");
  const [keys, setKeys] = useState<{ address: string; secret: string } | null>(
    null,
  );
  const [reveal, setReveal] = useState(false);
  const { result, error, running, run } = useToolTask();

  if (tool === "keypair")
    return (
      <ToolForm>
        <ToolNote>
          The secret stays in this tool until you leave the page. Keep test keys
          separate from accounts with real funds.
        </ToolNote>
        <ToolActions>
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
        </ToolActions>
        {keys && (
          <>
            <Field label="Test public key" value={keys.address} readOnly mono />
            <ToolActions>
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
            </ToolActions>
            {reveal && (
              <Field
                label="Test secret key"
                value={keys.secret}
                readOnly
                mono
              />
            )}
          </>
        )}
      </ToolForm>
    );

  if (tool === "muxed")
    return (
      <ToolForm>
        <FieldGrid>
          <Field
            label="Base account"
            value={address}
            change={setAddress}
            placeholder="G…"
            mono
          />
          <Field label="Muxed ID" value={id} change={setId} maxLength={20} />
        </FieldGrid>
        <ToolActions>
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
        </ToolActions>
        <Field
          label="Existing M-address"
          value={muxedInput}
          change={setMuxedInput}
          placeholder="M…"
          mono
        />
        <ToolActions>
          <Action
            disabled={!muxedInput || running}
            run={() => run(() => parseMuxed(muxedInput))}
          >
            Parse M-address
          </Action>
        </ToolActions>
        <Result value={result} error={error} busy={running} />
      </ToolForm>
    );

  return (
    <ToolForm
      as="form"
      onSubmit={(event) => {
        event.preventDefault();
        if (running) return;
        void run(async () => {
          const account = classicAddress(address);
          if (tool === "account") return queryHorizon("accounts", account);
          await testnetRpc.requestAirdrop(account);
          return {
            message: "Friendbot returned a funded account.",
            address: account,
          };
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
      <ToolActions>
        <Button variant="primary" disabled={!address.trim() || running}>
          {tool === "fund" ? "Request test XLM" : "Look up account"}
        </Button>
        {walletAddress && (
          <Action run={() => setAddress(walletAddress)}>Use wallet</Action>
        )}
      </ToolActions>
      <Result value={result} error={error} busy={running} />
    </ToolForm>
  );
}
