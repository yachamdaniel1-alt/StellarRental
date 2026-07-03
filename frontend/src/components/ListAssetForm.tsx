"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { hashAssetName, hexToBytes, parseAmount } from "@/lib/utils";
import { listAsset } from "@/lib/contract";

interface ListAssetFormProps {
  publicKey: string;
}

const KNOWN_TOKENS = [
  {
    label: "USDC (Testnet)",
    value: "CBIELTK6YBZJU5UP2WWQEQPMVOJFHV3CFZG55KCBMJH",
  },
  { label: "XLM (Native)", value: "native" },
];

export default function ListAssetForm({ publicKey }: ListAssetFormProps) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [token, setToken] = useState(KNOWN_TOKENS[0].value);
  const [customToken, setCustomToken] = useState("");
  const [dailyRate, setDailyRate] = useState("");
  const [deposit, setDeposit] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  const selectedToken = token === "custom" ? customToken : token;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name || !selectedToken || !dailyRate || !deposit) return;

    setStatus("loading");
    setMessage("Hashing asset name…");

    try {
      const nameHashHex = await hashAssetName(name);
      const nameHashBytes = hexToBytes(nameHashHex);

      setMessage("Simulating transaction…");
      const rateRaw = parseAmount(dailyRate);
      const depositRaw = parseAmount(deposit);

      const txHash = await listAsset(
        publicKey,
        nameHashBytes,
        selectedToken,
        rateRaw,
        depositRaw
      );

      setStatus("success");
      setMessage(`Asset listed! Tx: ${txHash.slice(0, 12)}…`);
      setTimeout(() => router.push("/"), 2000);
    } catch (err) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "Transaction failed");
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-6 rounded-2xl bg-dark-800/70 border border-dark-700 p-8 backdrop-blur-sm"
    >
      {/* Asset Name */}
      <div className="flex flex-col gap-2">
        <label htmlFor="asset-name" className="text-sm font-semibold text-dark-300">
          Asset Name
        </label>
        <input
          id="asset-name"
          type="text"
          required
          placeholder="e.g. Canon EOS R5 Camera"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="
            rounded-xl bg-dark-900 border border-dark-600 px-4 py-3 text-white
            placeholder:text-dark-500 focus:outline-none focus:border-primary-500
            transition-colors duration-200
          "
        />
        <p className="text-xs text-dark-500">
          Name is hashed with SHA-256 before storing — never stored in plain text on-chain.
        </p>
      </div>

      {/* Token */}
      <div className="flex flex-col gap-2">
        <label htmlFor="token-select" className="text-sm font-semibold text-dark-300">
          Payment Token
        </label>
        <select
          id="token-select"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          className="
            rounded-xl bg-dark-900 border border-dark-600 px-4 py-3 text-white
            focus:outline-none focus:border-primary-500 transition-colors duration-200
          "
        >
          {KNOWN_TOKENS.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
          <option value="custom">Custom token address…</option>
        </select>
        {token === "custom" && (
          <input
            id="custom-token"
            type="text"
            required
            placeholder="Token contract address (C…)"
            value={customToken}
            onChange={(e) => setCustomToken(e.target.value)}
            className="
              rounded-xl bg-dark-900 border border-dark-600 px-4 py-3 text-white font-mono text-sm
              placeholder:text-dark-500 focus:outline-none focus:border-primary-500 transition-colors
            "
          />
        )}
      </div>

      {/* Daily Rate */}
      <div className="flex flex-col gap-2">
        <label htmlFor="daily-rate" className="text-sm font-semibold text-dark-300">
          Daily Rate
        </label>
        <div className="relative">
          <input
            id="daily-rate"
            type="number"
            required
            min="0.0000001"
            step="0.0000001"
            placeholder="0.00"
            value={dailyRate}
            onChange={(e) => setDailyRate(e.target.value)}
            className="
              w-full rounded-xl bg-dark-900 border border-dark-600 px-4 py-3 pr-20 text-white
              placeholder:text-dark-500 focus:outline-none focus:border-primary-500 transition-colors
            "
          />
          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-dark-400">
            / day
          </span>
        </div>
      </div>

      {/* Deposit */}
      <div className="flex flex-col gap-2">
        <label htmlFor="deposit-amount" className="text-sm font-semibold text-dark-300">
          Security Deposit
        </label>
        <input
          id="deposit-amount"
          type="number"
          required
          min="0.0000001"
          step="0.0000001"
          placeholder="0.00"
          value={deposit}
          onChange={(e) => setDeposit(e.target.value)}
          className="
            rounded-xl bg-dark-900 border border-dark-600 px-4 py-3 text-white
            placeholder:text-dark-500 focus:outline-none focus:border-primary-500 transition-colors
          "
        />
        <p className="text-xs text-dark-500">
          Held in on-chain escrow; returned when renter returns the asset.
        </p>
      </div>

      {/* Status message */}
      {status !== "idle" && (
        <div
          className={`
            rounded-xl px-4 py-3 text-sm
            ${status === "loading" ? "bg-dark-700 text-dark-300 animate-pulse" : ""}
            ${status === "success" ? "bg-primary-900/40 text-primary-300 border border-primary-700/40" : ""}
            ${status === "error" ? "bg-red-900/40 text-red-300 border border-red-700/40" : ""}
          `}
        >
          {message}
        </div>
      )}

      {/* Submit */}
      <button
        id="list-asset-submit"
        type="submit"
        disabled={status === "loading"}
        className="
          group relative overflow-hidden rounded-xl
          bg-gradient-to-r from-primary-600 to-primary-700
          px-6 py-3.5 text-base font-bold text-white
          shadow-glow transition-all duration-300
          hover:scale-[1.02] hover:shadow-[0_0_30px_rgba(5,150,105,0.5)]
          disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:scale-100
        "
      >
        <span className="relative z-10">
          {status === "loading" ? "Processing…" : "List Asset on-chain →"}
        </span>
        <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity" />
      </button>
    </form>
  );
}
