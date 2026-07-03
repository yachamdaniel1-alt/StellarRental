/**
 * contract.ts — Soroban contract interaction layer
 *
 * Wraps all on-chain calls via @stellar/stellar-sdk's SorobanRpc.
 * Every function that mutates state builds a transaction, signs it
 * with Freighter, and submits it.
 */

import {
  Contract,
  Networks,
  SorobanRpc,
  TransactionBuilder,
  xdr,
  nativeToScVal,
  scValToNative,
  BASE_FEE,
  Keypair,
} from "@stellar/stellar-sdk";
import { signWithFreighter } from "./wallet";

// ── Network config ─────────────────────────────────────────────────────────────

const CONTRACT_ID = process.env.NEXT_PUBLIC_CONTRACT_ID ?? "";
const RPC_URL =
  process.env.NEXT_PUBLIC_RPC_URL ?? "https://soroban-testnet.stellar.org";
const NETWORK_PASSPHRASE =
  process.env.NEXT_PUBLIC_NETWORK_PASSPHRASE ??
  Networks.TESTNET;

export interface AssetData {
  id: bigint;
  owner: string;
  nameHash: string;
  token: string;
  dailyRate: bigint;
  depositAmount: bigint;
  available: boolean;
  currentRenter: string | null;
  rentalEnd: bigint | null;
  totalRentals: number;
}

export interface RentalData {
  assetId: bigint;
  renter: string;
  start: bigint;
  end: bigint;
  dailyRate: bigint;
  depositAmount: bigint;
  totalRentalFee: bigint;
  depositReturned: boolean;
}

// ── RPC helpers ───────────────────────────────────────────────────────────────

function rpc(): SorobanRpc.Server {
  return new SorobanRpc.Server(RPC_URL, { allowHttp: RPC_URL.startsWith("http://") });
}

function contract(): Contract {
  return new Contract(CONTRACT_ID);
}

async function simulateAndSend(
  publicKey: string,
  operation: xdr.Operation
): Promise<string> {
  const server = rpc();
  const account = await server.getAccount(publicKey);

  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(operation)
    .setTimeout(30)
    .build();

  const sim = await server.simulateTransaction(tx);
  if (SorobanRpc.Api.isSimulationError(sim)) {
    throw new Error(`Simulation failed: ${sim.error}`);
  }

  const assembled = SorobanRpc.assembleTransaction(tx, sim).build();
  const signedXdr = await signWithFreighter(assembled.toXDR(), NETWORK_PASSPHRASE);

  const signedTx = TransactionBuilder.fromXDR(signedXdr, NETWORK_PASSPHRASE);
  const sendResult = await server.sendTransaction(signedTx);

  if (sendResult.status === "ERROR") {
    throw new Error(`Send failed: ${JSON.stringify(sendResult.errorResult)}`);
  }

  // Poll for completion
  let hash = sendResult.hash;
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const status = await server.getTransaction(hash);
    if (status.status === SorobanRpc.Api.GetTransactionStatus.SUCCESS) {
      return hash;
    }
    if (status.status === SorobanRpc.Api.GetTransactionStatus.FAILED) {
      throw new Error("Transaction failed on-chain");
    }
  }
  throw new Error("Transaction timed out");
}

// ── Type conversion helpers ───────────────────────────────────────────────────

function scValToAsset(val: xdr.ScVal): AssetData {
  const map = scValToNative(val) as Record<string, unknown>;
  return {
    id: BigInt(String(map["id"])),
    owner: String(map["owner"]),
    nameHash: Buffer.from(map["name_hash"] as Uint8Array).toString("hex"),
    token: String(map["token"]),
    dailyRate: BigInt(String(map["daily_rate"])),
    depositAmount: BigInt(String(map["deposit_amount"])),
    available: Boolean(map["available"]),
    currentRenter: map["current_renter"]
      ? String(map["current_renter"])
      : null,
    rentalEnd: map["rental_end"] ? BigInt(String(map["rental_end"])) : null,
    totalRentals: Number(map["total_rentals"]),
  };
}

function scValToRental(val: xdr.ScVal): RentalData {
  const map = scValToNative(val) as Record<string, unknown>;
  return {
    assetId: BigInt(String(map["asset_id"])),
    renter: String(map["renter"]),
    start: BigInt(String(map["start"])),
    end: BigInt(String(map["end"])),
    dailyRate: BigInt(String(map["daily_rate"])),
    depositAmount: BigInt(String(map["deposit_amount"])),
    totalRentalFee: BigInt(String(map["total_rental_fee"])),
    depositReturned: Boolean(map["deposit_returned"]),
  };
}

// ── Read functions (simulated, no signing) ────────────────────────────────────

export async function getAllAssets(): Promise<AssetData[]> {
  const server = rpc();
  const c = contract();

  // Use a throw-away keypair for read-only simulation
  const dummyKey = Keypair.random();
  const account = await server.getAccount(dummyKey.publicKey()).catch(() => null);

  if (!account) {
    // Fallback: return empty until account is funded
    return [];
  }

  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(c.call("get_all_assets"))
    .setTimeout(30)
    .build();

  const sim = await server.simulateTransaction(tx);
  if (SorobanRpc.Api.isSimulationError(sim) || !sim.result) return [];

  const native = scValToNative(sim.result.retval) as unknown[];
  return (native as xdr.ScVal[]).map(scValToAsset);
}

export async function getAsset(id: bigint): Promise<AssetData | null> {
  const server = rpc();
  const c = contract();
  const dummyKey = Keypair.random();
  const account = await server.getAccount(dummyKey.publicKey()).catch(() => null);
  if (!account) return null;

  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(c.call("get_asset", nativeToScVal(id, { type: "u64" })))
    .setTimeout(30)
    .build();

  const sim = await server.simulateTransaction(tx);
  if (SorobanRpc.Api.isSimulationError(sim) || !sim.result) return null;
  return scValToAsset(sim.result.retval);
}

export async function getActiveRental(assetId: bigint): Promise<RentalData | null> {
  const server = rpc();
  const c = contract();
  const dummyKey = Keypair.random();
  const account = await server.getAccount(dummyKey.publicKey()).catch(() => null);
  if (!account) return null;

  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(c.call("get_active_rental", nativeToScVal(assetId, { type: "u64" })))
    .setTimeout(30)
    .build();

  const sim = await server.simulateTransaction(tx);
  if (SorobanRpc.Api.isSimulationError(sim) || !sim.result) return null;
  return scValToRental(sim.result.retval);
}

// ── Write functions ───────────────────────────────────────────────────────────

export async function listAsset(
  publicKey: string,
  nameHash: Uint8Array,
  token: string,
  dailyRate: bigint,
  depositAmount: bigint
): Promise<string> {
  const c = contract();
  const op = c.call(
    "list_asset",
    nativeToScVal(publicKey, { type: "address" }),
    xdr.ScVal.scvBytes(Buffer.from(nameHash)),
    nativeToScVal(token, { type: "address" }),
    nativeToScVal(dailyRate, { type: "i128" }),
    nativeToScVal(depositAmount, { type: "i128" })
  );
  return simulateAndSend(publicKey, op);
}

export async function rentAsset(
  publicKey: string,
  assetId: bigint,
  rentalDays: number
): Promise<string> {
  const c = contract();
  const op = c.call(
    "rent_asset",
    nativeToScVal(publicKey, { type: "address" }),
    nativeToScVal(assetId, { type: "u64" }),
    nativeToScVal(rentalDays, { type: "u32" })
  );
  return simulateAndSend(publicKey, op);
}

export async function returnAsset(
  publicKey: string,
  assetId: bigint
): Promise<string> {
  const c = contract();
  const op = c.call(
    "return_asset",
    nativeToScVal(publicKey, { type: "address" }),
    nativeToScVal(assetId, { type: "u64" })
  );
  return simulateAndSend(publicKey, op);
}

export async function claimDeposit(
  publicKey: string,
  assetId: bigint
): Promise<string> {
  const c = contract();
  const op = c.call(
    "claim_deposit",
    nativeToScVal(publicKey, { type: "address" }),
    nativeToScVal(assetId, { type: "u64" })
  );
  return simulateAndSend(publicKey, op);
}

export async function delistAsset(
  publicKey: string,
  assetId: bigint
): Promise<string> {
  const c = contract();
  const op = c.call(
    "delist_asset",
    nativeToScVal(publicKey, { type: "address" }),
    nativeToScVal(assetId, { type: "u64" })
  );
  return simulateAndSend(publicKey, op);
}
