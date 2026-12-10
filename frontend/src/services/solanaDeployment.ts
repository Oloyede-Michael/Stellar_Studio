import { Buffer } from "buffer";
import {
  Connection, Keypair, PublicKey, SYSVAR_CLOCK_PUBKEY, SYSVAR_RENT_PUBKEY,
  SystemProgram, Transaction, TransactionInstruction, VersionedTransaction, clusterApiUrl,
} from "@solana/web3.js";

// Upgradeable BPF loader v3 layout from solana-loader-v3-interface.
const LOADER = new PublicKey("BPFLoaderUpgradeab1e11111111111111111111111");
const BUFFER_METADATA = 37;
const PROGRAM_BYTES = 36;
const PROGRAM_DATA_METADATA = 45;
const CHUNK_BYTES = 900;
const SIGN_BATCH = 8;

type Sign = (transactions: Uint8Array[]) => Promise<readonly Uint8Array[]>;
type Deployment = { buffer?: string; program?: string; pendingUntil?: number; signature?: string };
type Save = (deployment: Deployment) => void;

export function solanaDevnet() {
  return new Connection(process.env.NEXT_PUBLIC_CHAINWORK_SOLANA_DEVNET_RPC || clusterApiUrl("devnet"), "confirmed");
}

function loaderInstruction(tag: number, keys: TransactionInstruction["keys"], payload = Buffer.alloc(0)) {
  const discriminator = Buffer.alloc(4);
  discriminator.writeUInt32LE(tag);
  return new TransactionInstruction({ programId: LOADER, keys, data: Buffer.concat([discriminator, payload]) });
}

function account(pubkey: PublicKey, isWritable = false, isSigner = false) {
  return { pubkey, isWritable, isSigner };
}

export async function reviewSolana(rpc: Connection, owner: string, artifactSize: number) {
  const [buffer, data, program, balance] = await Promise.all([
    rpc.getMinimumBalanceForRentExemption(BUFFER_METADATA + artifactSize),
    rpc.getMinimumBalanceForRentExemption(PROGRAM_DATA_METADATA + artifactSize),
    rpc.getMinimumBalanceForRentExemption(PROGRAM_BYTES),
    rpc.getBalance(new PublicKey(owner)),
  ]);
  return { buffer, data, program, balance, transactions: Math.ceil(artifactSize / CHUNK_BYTES) + 2 };
}

async function confirm(rpc: Connection, signature: string, lastValidBlockHeight: number) {
  for (let attempt = 0; attempt < 75; attempt++) {
    const result = (await rpc.getSignatureStatuses([signature], { searchTransactionHistory: true })).value[0];
    if (result?.err) throw new Error(`Solana rejected a deployment transaction (${signature}).`);
    if (result?.confirmationStatus === "confirmed" || result?.confirmationStatus === "finalized") return;
    if (await rpc.getBlockHeight() > lastValidBlockHeight && !result) break;
    await new Promise((resolve) => setTimeout(resolve, 800));
  }
  throw new Error("Solana has not confirmed the transaction. Check its status before retrying.");
}

async function send(rpc: Connection, owner: PublicKey, sign: Sign, instructions: TransactionInstruction[][],
  extraSigner?: Keypair, onSend?: (expires: number, signature?: string) => void) {
  const latest = await rpc.getLatestBlockhash();
  const transactions = instructions.map((group) => {
    const transaction = new Transaction({ feePayer: owner, recentBlockhash: latest.blockhash }).add(...group);
    const versioned = new VersionedTransaction(transaction.compileMessage());
    if (extraSigner) versioned.sign([extraSigner]);
    return versioned;
  });
  const signed = await sign(transactions.map((transaction) => transaction.serialize()));
  if (signed.length !== transactions.length) throw new Error("The wallet returned an incomplete batch.");
  const signatures = [];
  for (let index = 0; index < signed.length; index++) {
    const message = VersionedTransaction.deserialize(signed[index]).message.serialize();
    if (!Buffer.from(message).equals(Buffer.from(transactions[index].message.serialize()))) {
      throw new Error("The wallet modified a deployment transaction. Choose another Devnet wallet.");
    }
    onSend?.(latest.lastValidBlockHeight);
    const signature = await rpc.sendRawTransaction(signed[index]);
    onSend?.(latest.lastValidBlockHeight, signature);
    signatures.push(signature);
  }
  for (const signature of signatures) await confirm(rpc, signature, latest.lastValidBlockHeight);
  return signatures[0];
}

async function readBuffer(rpc: Connection, buffer: PublicKey, owner: PublicKey) {
  const data = await rpc.getAccountInfo(buffer);
  if (!data) return null;
  if (!data.owner.equals(LOADER) || data.data.length < BUFFER_METADATA || data.data.readUInt32LE() !== 1 ||
      data.data[4] !== 1 || !new PublicKey(data.data.subarray(5, BUFFER_METADATA)).equals(owner)) {
    throw new Error("This upload buffer does not belong to the connected wallet.");
  }
  return data.data.subarray(BUFFER_METADATA);
}

export async function publishSolana(rpc: Connection, address: string, sign: Sign, programBytes: Uint8Array,
  saved: Deployment, save: Save, report: (message: string) => void) {
  const owner = new PublicKey(address);
  const candidate = Buffer.from(programBytes);
  if (candidate.readUInt32BE(0) !== 0x7f454c46) throw new Error("This build is not a Solana program.");
  if (saved.program && (await rpc.getAccountInfo(new PublicKey(saved.program)))?.executable) {
    return { address: saved.program, signature: saved.signature };
  }
  let buffer = saved.buffer ? new PublicKey(saved.buffer) : null;
  let existing = buffer ? await readBuffer(rpc, buffer, owner) : null;
  if (saved.pendingUntil && await rpc.getBlockHeight() <= saved.pendingUntil && (!existing || saved.program)) {
    throw new Error("The previous deployment transaction is still pending. Try again after it confirms or expires.");
  }
  const rents = await reviewSolana(rpc, address, candidate.length);
  if (!existing || !buffer) {
    const key = Keypair.generate();
    buffer = key.publicKey;
    const publicKey = buffer.toBase58();
    report("Approve the temporary upload buffer in your wallet");
    await send(rpc, owner, sign, [[SystemProgram.createAccount({ fromPubkey: owner, newAccountPubkey: buffer,
      lamports: rents.buffer, space: BUFFER_METADATA + candidate.length, programId: LOADER }),
    loaderInstruction(0, [account(buffer, true), account(owner)])]], key,
    (pendingUntil) => save({ buffer: publicKey, pendingUntil }));
    existing = await readBuffer(rpc, buffer, owner);
    save({ buffer: publicKey });
  }
  if (!existing || existing.length !== candidate.length) throw new Error("The upload buffer does not match this build.");
  const pending = [];
  for (let offset = 0; offset < candidate.length; offset += CHUNK_BYTES) {
    const bytes = candidate.subarray(offset, offset + CHUNK_BYTES);
    if (bytes.equals(existing.subarray(offset, offset + bytes.length))) continue;
    const header = Buffer.alloc(12);
    header.writeUInt32LE(offset);
    header.writeBigUInt64LE(BigInt(bytes.length), 4);
    pending.push([loaderInstruction(1, [account(buffer, true), account(owner, false, true)], Buffer.concat([header, bytes]))]);
  }
  for (let offset = 0; offset < pending.length; offset += SIGN_BATCH) {
    report(`Approve program upload batch ${Math.floor(offset / SIGN_BATCH) + 1} of ${Math.ceil(pending.length / SIGN_BATCH)}`);
    await send(rpc, owner, sign, pending.slice(offset, offset + SIGN_BATCH));
  }
  if (!(await readBuffer(rpc, buffer, owner))?.equals(candidate)) throw new Error("The uploaded bytes are incomplete. Resume deployment to upload the remaining bytes.");
  const program = Keypair.generate();
  const programId = program.publicKey;
  const [programData] = PublicKey.findProgramAddressSync([programId.toBuffer()], LOADER);
  const size = Buffer.alloc(8);
  size.writeBigUInt64LE(BigInt(candidate.length));
  report("Approve the final deployment in your wallet");
  const signature = await send(rpc, owner, sign, [[SystemProgram.createAccount({ fromPubkey: owner,
    newAccountPubkey: programId, lamports: rents.program, space: PROGRAM_BYTES, programId: LOADER }),
  loaderInstruction(2, [account(owner, true, true), account(programData, true), account(programId, true), account(buffer, true),
    account(SYSVAR_RENT_PUBKEY), account(SYSVAR_CLOCK_PUBKEY), account(SystemProgram.programId), account(owner, false, true)], size)]], program,
  (pendingUntil, signature) => save({ buffer: buffer.toBase58(), program: programId.toBase58(), pendingUntil, signature }));
  return { address: programId.toBase58(), signature };
}

export async function releaseSolanaBuffer(rpc: Connection, address: string, sign: Sign, saved: Deployment) {
  if (!saved.buffer) return;
  const authority = new PublicKey(address);
  const buffer = new PublicKey(saved.buffer);
  if (saved.pendingUntil && await rpc.getBlockHeight() <= saved.pendingUntil) throw new Error("Wait for the pending transaction to confirm or expire before closing the buffer.");
  if (await readBuffer(rpc, buffer, authority)) {
    await send(rpc, authority, sign, [[loaderInstruction(5, [account(buffer, true), account(authority, true, true), account(authority, false, true)])]]);
  }
}
