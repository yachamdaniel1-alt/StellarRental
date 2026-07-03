/**
 * utils.ts — Shared utility functions for the StellarRental frontend
 */

// ── Token amount formatting ────────────────────────────────────────────────────

/**
 * Convert a raw stroops value (i128 as string) to a human-readable amount.
 * Stellar's native token and USDC both use 7 decimal places.
 */
export function formatAmount(raw: string | bigint | number, decimals = 7): string {
  const value = BigInt(raw.toString());
  const divisor = BigInt(10 ** decimals);
  const integer = value / divisor;
  const fraction = value % divisor;
  const fractionStr = fraction.toString().padStart(decimals, "0").replace(/0+$/, "");
  return fractionStr.length > 0 ? `${integer}.${fractionStr}` : `${integer}`;
}

/**
 * Parse a human-readable amount string to raw units.
 */
export function parseAmount(amount: string, decimals = 7): bigint {
  const [intPart, fracPart = ""] = amount.split(".");
  const paddedFrac = fracPart.padEnd(decimals, "0").slice(0, decimals);
  return BigInt(intPart + paddedFrac);
}

// ── Date / time ────────────────────────────────────────────────────────────────

/**
 * Convert a Unix timestamp (seconds) to a human-readable date string.
 */
export function timestampToDate(ts: number | bigint): string {
  const date = new Date(Number(ts) * 1000);
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/**
 * Return the number of days remaining until a Unix timestamp.
 * Returns 0 if the timestamp is in the past.
 */
export function daysRemaining(endTs: number | bigint): number {
  const nowMs = Date.now();
  const endMs = Number(endTs) * 1000;
  const diff = endMs - nowMs;
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

/**
 * Check whether a rental period has expired (past the end timestamp).
 */
export function isExpired(endTs: number | bigint): boolean {
  return Number(endTs) * 1000 < Date.now();
}

/**
 * Check whether the 24-hour claim buffer has passed.
 */
export function canClaimDeposit(endTs: number | bigint): boolean {
  const BUFFER_SECONDS = 86_400; // 24 hours
  return (Number(endTs) + BUFFER_SECONDS) * 1000 < Date.now();
}

// ── Address formatting ────────────────────────────────────────────────────────

/**
 * Truncate a Stellar public key for display: GABCD…WXYZ
 */
export function truncateAddress(address: string, chars = 6): string {
  if (address.length <= chars * 2) return address;
  return `${address.slice(0, chars)}…${address.slice(-chars)}`;
}

// ── Name hashing (SHA-256) ────────────────────────────────────────────────────

/**
 * Hash an asset name using SHA-256 via the Web Crypto API.
 * Returns a 64-character hex string representing the 32-byte hash.
 */
export async function hashAssetName(name: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(name);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Convert a hex string to a Uint8Array (for Soroban BytesN<32>).
 */
export function hexToBytes(hex: string): Uint8Array {
  const result = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    result[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return result;
}

// ── Cost calculation ──────────────────────────────────────────────────────────

/**
 * Calculate rental total cost preview.
 */
export function calcRentalCost(
  dailyRate: bigint,
  days: number,
  depositAmount: bigint
): { rentalFee: bigint; totalCharge: bigint } {
  const rentalFee = dailyRate * BigInt(days);
  const totalCharge = rentalFee + depositAmount;
  return { rentalFee, totalCharge };
}

// ── Token label ───────────────────────────────────────────────────────────────

/**
 * Return a short label for a token address.
 * In production this would look up the token metadata from the network.
 */
export function tokenLabel(address: string): string {
  // Well-known testnet USDC issuer prefix
  if (address.startsWith("CBIELTK6YBZJU5UP2WWQEQPMVOJ")) return "USDC";
  if (address === "native") return "XLM";
  return truncateAddress(address, 4);
}
