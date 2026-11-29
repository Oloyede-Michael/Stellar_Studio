import { StellarWalletsKit } from "@creit.tech/stellar-wallets-kit/sdk";
import { AlbedoModule } from "@creit.tech/stellar-wallets-kit/modules/albedo";
import { HanaModule } from "@creit.tech/stellar-wallets-kit/modules/hana";
import { RabetModule } from "@creit.tech/stellar-wallets-kit/modules/rabet";
import { VarialModule } from "@creit.tech/stellar-wallets-kit/modules/varial";
import { xBullModule } from "@creit.tech/stellar-wallets-kit/modules/xbull";
import {
  Networks,
  SwkAppDarkTheme,
} from "@creit.tech/stellar-wallets-kit/types";
import { Keypair, StrKey, TransactionBuilder } from "@stellar/stellar-sdk";

StellarWalletsKit.init({
  network: Networks.TESTNET,
  modules: [
    new VarialModule(),
    new xBullModule(),
    new HanaModule(),
    new AlbedoModule(),
    new RabetModule(),
  ],
  authModal: { hideUnsupportedWallets: false },
  theme: SwkAppDarkTheme,
});

export { StellarWalletsKit };

export async function readWallet() {
  const saved = await StellarWalletsKit.getAddress();
  const adapter = StellarWalletsKit.selectedModule;
  const varial = adapter instanceof VarialModule;
  if (!varial && !(await adapter.isAvailable()))
    throw new Error("Your selected wallet is unavailable.");
  const { address } = varial
    ? await adapter.getAddress({ skipRequestAccess: true })
    : saved;
  if (!StrKey.isValidEd25519PublicKey(address))
    throw new Error("Select a Stellar account in your wallet.");
  // These modules accept the Testnet passphrase per signature. Varial also exposes its live network.
  const onTestnet =
    !varial ||
    (await StellarWalletsKit.getNetwork()).networkPassphrase ===
      Networks.TESTNET;
  return { address, name: adapter.productName, onTestnet };
}

async function signingOptions(address: string) {
  const wallet = await readWallet();
  if (wallet.address !== address || !wallet.onTestnet) {
    throw new Error(
      "Select the reviewed account on Stellar Testnet and try again.",
    );
  }
  return { address, networkPassphrase: Networks.TESTNET };
}

export async function signTestnetTransaction(
  xdr: string,
  address: string,
): Promise<string> {
  const options = await signingOptions(address);
  const { signedTxXdr, signerAddress } =
    await StellarWalletsKit.signTransaction(xdr, options);
  if (!signedTxXdr)
    throw new Error("The wallet did not return a signed transaction.");
  const reviewed = TransactionBuilder.fromXdr(xdr, Networks.TESTNET);
  const signed = TransactionBuilder.fromXdr(signedTxXdr, Networks.TESTNET);
  const hash = reviewed.hash();
  const signedHash = signed.hash();
  const signer = Keypair.fromPublicKey(address);
  if (
    (signerAddress && signerAddress !== address) ||
    !hash.every((byte, index) => signedHash[index] === byte) ||
    !signed.signatures.some((signature) =>
      signer.verify(hash, signature.signature),
    )
  ) {
    throw new Error(
      "The wallet did not sign the reviewed Testnet transaction.",
    );
  }
  return signedTxXdr;
}

export async function signTestnetMessage(
  message: string,
  address: string,
): Promise<string> {
  const options = await signingOptions(address);
  const { signedMessage, signerAddress } = await StellarWalletsKit.signMessage(
    message,
    options,
  );
  if (!signedMessage || (signerAddress && signerAddress !== address)) {
    throw new Error("The wallet did not sign with the selected account.");
  }
  return signedMessage;
}
