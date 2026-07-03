/**
 * wallet.ts — Freighter wallet integration helpers
 */

import {
  isConnected,
  getAddress,
  signTransaction,
  getNetworkDetails,
} from "@stellar/freighter-api";

export interface WalletState {
  isConnected: boolean;
  publicKey: string | null;
  network: string | null;
}

/**
 * Check if Freighter is installed and the user is connected.
 */
export async function checkWalletConnection(): Promise<WalletState> {
  try {
    const connected = await isConnected();
    if (!connected.isConnected) {
      return { isConnected: false, publicKey: null, network: null };
    }

    const addressResult = await getAddress();
    const networkResult = await getNetworkDetails();

    return {
      isConnected: true,
      publicKey: addressResult.address ?? null,
      network: networkResult.networkPassphrase ?? null,
    };
  } catch {
    return { isConnected: false, publicKey: null, network: null };
  }
}

/**
 * Request wallet connection.
 * Returns the public key on success or null if the user rejected.
 */
export async function connectWallet(): Promise<string | null> {
  try {
    const addressResult = await getAddress();
    return addressResult.address ?? null;
  } catch {
    return null;
  }
}

/**
 * Sign a Stellar XDR transaction with Freighter.
 */
export async function signWithFreighter(
  xdr: string,
  networkPassphrase: string
): Promise<string> {
  const result = await signTransaction(xdr, { networkPassphrase });
  if ("error" in result) {
    throw new Error(`Freighter signing failed: ${result.error}`);
  }
  return result.signedTxXdr;
}
