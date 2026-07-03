"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { AssetData } from "@/lib/contract";
import { returnAsset } from "@/lib/contract";
import { formatAmount, tokenLabel } from "@/lib/utils";

interface ReturnPanelProps {
  asset: AssetData;
  publicKey: string;
}

export default function ReturnPanel({ asset, publicKey }: ReturnPanelProps) {
  const router = useRouter();
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  const label = tokenLabel(asset.token);
  const deposit = formatAmount(asset.depositAmount);

  async function handleReturn() {
    setStatus("loading");
    setMessage("Submitting return transaction…");

    try {
      const txHash = await returnAsset(publicKey, asset.id);
      setStatus("success");
      setMessage(`Asset returned! Tx: ${txHash.slice(0, 12)}…`);
      setTimeout(() => router.push("/my-rentals"), 2000);
    } catch (err) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "Transaction failed");
    }
  }

  return (
    <div className="rounded-2xl bg-dark-800/70 border border-dark-700 p-6 backdrop-blur-sm">
      <h3 className="text-lg font-bold text-white mb-2">Active Rental</h3>
      <p className="text-sm text-dark-400 mb-4">
        You are currently renting this asset. Perform the return process on-chain once
        you have returned the equipment to its owner to reclaim your security deposit.
      </p>

      <div className="bg-dark-900/60 rounded-xl p-4 border border-dark-700 mb-4 flex justify-between items-center">
        <div>
          <span className="text-xs text-dark-500 block">Pending Refund</span>
          <span className="text-lg font-bold text-accent-400">
            {deposit} {label}
          </span>
        </div>
        <div className="text-right">
          <span className="text-xs text-dark-500 block">Status</span>
          <span className="text-xs font-semibold text-primary-400 bg-primary-950/60 px-2 py-0.5 rounded border border-primary-800/40">
            In escrow
          </span>
        </div>
      </div>

      {status !== "idle" && (
        <div
          className={`
            rounded-xl px-4 py-2.5 text-xs mb-4
            ${status === "loading" ? "bg-dark-700 text-dark-300 animate-pulse" : ""}
            ${status === "success" ? "bg-primary-900/40 text-primary-300 border border-primary-700/40" : ""}
            ${status === "error" ? "bg-red-900/40 text-red-300 border border-red-700/40" : ""}
          `}
        >
          {message}
        </div>
      )}

      <button
        id="return-submit-btn"
        onClick={handleReturn}
        disabled={status === "loading"}
        className="
          w-full group relative overflow-hidden rounded-xl
          bg-gradient-to-r from-accent-600 to-accent-700
          px-5 py-3 text-sm font-bold text-white
          shadow-glow-accent transition-all duration-300
          hover:scale-[1.02] hover:shadow-[0_0_20px_rgba(249,115,22,0.4)]
          disabled:opacity-60 disabled:cursor-not-allowed
        "
      >
        <span className="relative z-10">Return Asset & Claim Deposit →</span>
        <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity" />
      </button>
    </div>
  );
}
