"use client";

import { useState } from "react";
import {
  FeeBumpTransaction,
  Keypair,
  Transaction,
  xdr,
} from "@stellar/stellar-sdk";
import { useWallet } from "@/context/WalletContext";
import {
  buildPayment,
  classicAddress,
  hex,
  importTransaction,
  queryRpc,
  saveItem,
  signerFor,
  testnetRpc,
  wrapFeeBump,
  type Envelope,
  type PaymentInput,
} from "@/services/stellarTools";
import { Button } from "@/components/ui/button";
import { inputVariants } from "@/components/ui/input";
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

const emptyPayment: PaymentInput = {
  source: "",
  destination: "",
  amount: "",
  assetCode: "",
  issuer: "",
  memo: "",
};

function describe(transaction: Envelope) {
  return {
    network: "Stellar Testnet",
    hash: hex(transaction.hash()),
    signer: signerFor(transaction),
    feeStroops: transaction.fee,
    envelope: xdr.TransactionEnvelope.fromXdr(
      transaction.toXdr(),
      "base64",
    ).toJson(),
  };
}

export function TransactionTools({
  mode,
}: {
  mode: "payment" | "transaction" | "fee-bump";
}) {
  const wallet = useWallet();
  const [inputs, setInputs] = useState(emptyPayment);
  const [changeTrust, setChangeTrust] = useState(false);
  const [input, setInput] = useState("");
  const [fee, setFee] = useState("100");
  const [tx, setTx] = useState<Envelope | null>(null);
  const [pendingHash, setPendingHash] = useState("");
  const [submittedHash, setSubmittedHash] = useState("");
  const [wasSaved, setWasSaved] = useState(false);
  const { result, error, running, run } = useToolTask();
  const soroban =
    tx instanceof Transaction &&
    tx.operations.length === 1 &&
    tx.operations[0].type === "invokeHostFunction";
  const activeSigner =
    tx && signerFor(tx) === wallet.walletAddress && wallet.onTestnet;

  function edit(change: () => void) {
    setTx(null);
    change();
  }
  function update(key: keyof PaymentInput, value: string) {
    edit(() => setInputs((previous) => ({ ...previous, [key]: value })));
  }
  function field(key: keyof PaymentInput, label: string, placeholder?: string) {
    return (
      <Field
        label={label}
        value={inputs[key]}
        change={(value) => update(key, value)}
        placeholder={placeholder}
      />
    );
  }
  function review(transaction: Envelope) {
    setTx(transaction);
    setWasSaved(false);
  }
  async function check(hash: string) {
    const ledger = await testnetRpc.getTransaction(hash);
    if (ledger.status === "NOT_FOUND") return { hash, status: ledger.status };
    setPendingHash("");
    setTx(null);
    setSubmittedHash(hash);
    return { hash, status: ledger.status, ledger: ledger.ledger };
  }
  async function submit(transaction: Envelope) {
    const signed = importTransaction(
      await wallet.signTestnetTransaction(
        transaction.toXdr(),
        signerFor(transaction),
      ),
    );
    const hash = hex(signed.hash());
    setPendingHash(hash);
    const submitted = await testnetRpc.sendTransaction(signed);
    if (submitted.status === "ERROR") {
      setPendingHash("");
      throw new Error(
        "Testnet rejected the signed transaction. Check the envelope and sequence.",
      );
    }
    return { submission: submitted.status, ...(await check(hash)) };
  }

  return (
    <ToolForm>
      <fieldset
        className="grid min-w-0 gap-3.5"
        disabled={running || !!pendingHash}
      >
        {mode === "payment" ? (
          <>
            <label className="grid content-start gap-1.25 text-[13px] text-[#e5dced]">
              Operation
              <select
                className={inputVariants()}
                value={changeTrust ? "trust" : "pay"}
                onChange={(event) => {
                  edit(() => setChangeTrust(event.target.value === "trust"));
                }}
              >
                <option value="pay">Payment</option>
                <option value="trust">Change trustline</option>
              </select>
            </label>
            <FieldGrid>
              {field("source", "Source account", "G…")}
              {!changeTrust && field("destination", "Recipient", "G… or M…")}
              {field(
                "amount",
                changeTrust ? "Trustline limit" : "Amount",
                "1.0",
              )}
              {field("assetCode", "Asset code", changeTrust ? "USDC" : "XLM")}
              {field("issuer", "Issuer address for issued assets", "G…")}
              {field("memo", "Memo (optional)")}
            </FieldGrid>
            <ToolActions>
              <Action
                primary
                disabled={
                  running || !!pendingHash || !inputs.source || !inputs.amount
                }
                run={() =>
                  run(async () => {
                    setTx(null);
                    return review(await buildPayment(inputs, changeTrust));
                  })
                }
              >
                Build unsigned transaction
              </Action>
              {wallet.walletAddress && (
                <Action
                  run={() => update("source", wallet.walletAddress ?? "")}
                >
                  Use wallet as source
                </Action>
              )}
            </ToolActions>
          </>
        ) : (
          <>
            <Field
              label={
                mode === "fee-bump"
                  ? "Signed inner transaction XDR"
                  : "Transaction envelope XDR"
              }
              value={input}
              change={(value) => edit(() => setInput(value))}
              multiline
              mono
              maxLength={262144}
            />
            {mode === "fee-bump" && (
              <FieldGrid>
                {field("source", "Fee source", "G…")}
                <Field
                  label="Base fee in stroops"
                  value={fee}
                  change={(value) => edit(() => setFee(value))}
                  maxLength={9}
                />
              </FieldGrid>
            )}
            <ToolActions>
              <Action
                primary
                disabled={
                  running ||
                  !!pendingHash ||
                  !input.trim() ||
                  (mode === "fee-bump" && !inputs.source)
                }
                run={() =>
                  run(() => {
                    setTx(null);
                    const imported = importTransaction(input);
                    return review(
                      mode === "fee-bump"
                        ? wrapFeeBump(imported, inputs.source, fee)
                        : imported,
                    );
                  })
                }
              >
                {mode === "fee-bump" ? "Build fee bump" : "Review transaction"}
              </Action>
              {mode === "fee-bump" && wallet.walletAddress && (
                <Action
                  run={() => update("source", wallet.walletAddress ?? "")}
                >
                  Use wallet as fee source
                </Action>
              )}
            </ToolActions>
          </>
        )}
      </fieldset>

      {tx && (
        <>
          <Field
            label="Reviewed envelope"
            value={tx.toXdr()}
            readOnly
            mono
            multiline
          />
          <Result value={describe(tx)} title="Review before signing" />
          <ToolActions>
            {soroban && (
              <Action
                disabled={running || !!pendingHash}
                run={() =>
                  run(() =>
                    queryRpc("simulateTransaction", {
                      transaction: tx.toXdr(),
                    }),
                  )
                }
              >
                Simulate Soroban call
              </Action>
            )}
            {soroban && !tx.signatures.length && (
              <Action
                disabled={running || !!pendingHash}
                run={() =>
                  run(async () =>
                    review(await testnetRpc.prepareTransaction(tx)),
                  )
                }
              >
                Prepare Soroban envelope
              </Action>
            )}
            <Action
              disabled={running || !activeSigner || !!pendingHash}
              run={() => run(() => submit(tx))}
            >
              Sign &amp; submit on Testnet
            </Action>
            <Action
              disabled={running || wasSaved}
              run={() =>
                run(() => {
                  const hash = hex(tx.hash());
                  saveItem({ kind: "Transaction", value: hash });
                  setWasSaved(true);
                  return { savedHash: hash };
                })
              }
            >
              {wasSaved ? "Hash saved" : "Save hash"}
            </Action>
          </ToolActions>
          {!activeSigner && (
            <ToolNote>
              Connect the reviewed signer on Testnet to submit.
            </ToolNote>
          )}
          {tx instanceof FeeBumpTransaction && (
            <ToolNote>
              Your wallet signs for the fee source. The inner transaction keeps
              its existing signatures.
            </ToolNote>
          )}
        </>
      )}

      {(pendingHash || submittedHash) && (
        <ToolActions>
          {pendingHash && (
            <Action
              disabled={running}
              run={() => run(() => check(pendingHash))}
            >
              Check status
            </Action>
          )}
          <Button asChild>
            <a
              href={`https://stellar.expert/explorer/testnet/tx/${pendingHash || submittedHash}`}
              target="_blank"
              rel="noreferrer"
            >
              View transaction ↗
            </a>
          </Button>
        </ToolActions>
      )}

      <Result
        value={result}
        busy={running}
        error={error}
        title="Transaction details"
      />
    </ToolForm>
  );
}

function signatureBytes(value: string) {
  const input = value.trim();
  const bytes = /^[0-9a-f]{128}$/i.test(input)
    ? Uint8Array.from(input.match(/../g) ?? [], (byte) => parseInt(byte, 16))
    : Uint8Array.from(atob(input), (character) => character.charCodeAt(0));
  if (bytes.length !== 64)
    throw new Error("Enter a 64-byte signature in base64 or hexadecimal.");
  return bytes;
}

export function MessageTool() {
  const { walletAddress, onTestnet, signTestnetMessage } = useWallet();
  const [message, setMessage] = useState("");
  const [signature, setSignature] = useState("");
  const [address, setAddress] = useState("");
  const { result, error, running, run } = useToolTask();

  return (
    <ToolForm>
      <Field label="Message" value={message} change={setMessage} multiline />
      <ToolActions>
        <Action
          primary
          disabled={!walletAddress || !onTestnet || running || !message}
          run={() =>
            run(async () => {
              if (!walletAddress) throw new Error("Connect a Testnet wallet.");
              const bytes = signatureBytes(
                await signTestnetMessage(message, walletAddress),
              );
              if (
                !Keypair.fromPublicKey(walletAddress).verifyMessage(
                  message,
                  bytes,
                )
              )
                throw new Error("The signature did not match the input.");
              const output = hex(bytes);
              setAddress(walletAddress);
              setSignature(output);
              return {
                signer: walletAddress,
                signature: output,
                verified: true,
              };
            })
          }
        >
          Sign message
        </Action>
      </ToolActions>
      {!onTestnet && (
        <ToolNote>
          Connect a wallet on Testnet to sign. You can verify an existing
          signature without a wallet.
        </ToolNote>
      )}
      <Field
        label="Signer address"
        value={address}
        change={setAddress}
        placeholder="G…"
        mono
      />
      <Field
        label="Signature"
        value={signature}
        change={setSignature}
        multiline
        mono
      />
      <ToolActions>
        <Action
          disabled={!address || !signature || !message || running}
          run={() =>
            run(() => {
              const signer = classicAddress(address);
              return {
                signer,
                valid: Keypair.fromPublicKey(signer).verifyMessage(
                  message,
                  signatureBytes(signature),
                ),
              };
            })
          }
        >
          Verify signature
        </Action>
      </ToolActions>
      <Result
        value={result}
        busy={running}
        error={error}
        title="Signature result"
      />
    </ToolForm>
  );
}
