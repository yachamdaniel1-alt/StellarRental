"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { AssetData } from "@/lib/contract";
import { rentAsset } from "@/lib/contract";
import { formatAmount, tokenLabel, calcRentalCost } from "@/lib/utils";

interface RentPanelProps {
  asset: AssetData;
  publicKey: string;
}

export default function RentPanel({ asset, publicKey }: RentPanelProps) {
  const router = useRouter();
  const [days, setDays] = useState<number>(1);
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  const label = tokenLabel(asset.token);
  const { rentalFee, totalCharge } = calcRentalCost(
    asset.dailyRate,
    days,
    asset.depositAmount
  );

  async function handleRent(e: React.FormEvent) {
    e.preventDefault();
    if (days <= 0) return;

    setStatus("loading");
    setMessage("Simulating transaction…");

    try {
      const txHash = await rentAsset(publicKey, asset.id, days);
      setStatus("success");
      setMessage(`Rental started! Tx: ${txHash.slice(0, 12)}…`);
      setTimeout(() => router.push("/my-rentals"), 2000);
    } catch (err) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "Transaction failed");
    }
  }

  return (
    <div className="rounded-2xl bg-dark-800/70 border border-dark-700 p-6 backdrop-blur-sm">
      <h3 className="text-lg font-bold text-white mb-4">Book Rental</h3>

      <form onSubmit={handleRent} className="flex flex-col gap-4">
        {/* Days Input */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="rental-days" className="text-xs font-semibold text-dark-400">
            Duration (days)
          </label>
          <input
            id="rental-days"
            type="number"
            min="1"
            required
            value={days}
            onChange={(e) => setDays(Math.max(1, parseInt(e.target.value) || 1))}
            className="
              rounded-xl bg-dark-900 border border-dark-600 px-4 py-2.5 text-white
              focus:outline-none focus:border-primary-500 transition-colors
            "
          />
        </div>

        {/* Price Breakdown */}
        <div className="bg-dark-900/60 rounded-xl p-4 border border-dark-700 flex flex-col gap-2">
          <div className="flex justify-between text-sm">
            <span className="text-dark-400">Daily Rate</span>
            <span className="font-mono text-white">
              {formatAmount(asset.dailyRate)} {label}
            </span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-dark-400">Rental Fee ({days} days)</span>
            <span className="font-mono text-white">
              {formatAmount(rentalFee)} {label}
            </span>
          </div>
          <div className="flex justify-between text-sm pb-2 border-b border-dark-800">
            <span className="text-dark-400">Escrowed Deposit</span>
            <span className="font-mono text-accent-400">
              {formatAmount(asset.depositAmount)} {label}
            </span>
          </div>
          <div className="flex justify-between text-base font-bold pt-1">
            <span className="text-white">Total Upfront Cost</span>
            <span className="font-mono text-primary-400">
              {formatAmount(totalCharge)} {label}
            </span>
          </div>
        </div>

        {/* Escrow note */}
        <p className="text-xs text-dark-500">
          * The total upfront cost is pulled from your wallet. The Rental Fee is sent
          immediately to the owner, and the Deposit is held securely in the contract escrow.
        </p>

        {/* Status message */}
        {status !== "idle" && (
          <div
            className={`
              rounded-xl px-4 py-2.5 text-xs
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
          id="rent-submit-btn"
          type="submit"
          disabled={status === "loading"}
          className="
            group relative overflow-hidden rounded-xl
            bg-gradient-to-r from-primary-600 to-primary-700
            px-5 py-3 text-sm font-bold text-white
            shadow-glow transition-all duration-300
            hover:scale-[1.02] hover:shadow-[0_0_20px_rgba(5,150,105,0.4)]
            disabled:opacity-60 disabled:cursor-not-allowed
          "
        >
          <span className="relative z-10">
            {status === "loading" ? "Confirming…" : "Rent Asset & Sign →"}
          </span>
          <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity" />
        </button>
      </form>
    </div>
  );
}
