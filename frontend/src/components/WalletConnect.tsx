"use client";

import { useState, useEffect } from "react";
import { checkWalletConnection, connectWallet } from "@/lib/wallet";
import { truncateAddress } from "@/lib/utils";

interface WalletConnectProps {
  onConnect?: (publicKey: string) => void;
}

export default function WalletConnect({ onConnect }: WalletConnectProps) {
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    checkWalletConnection().then((state) => {
      if (state.isConnected && state.publicKey) {
        setPublicKey(state.publicKey);
        onConnect?.(state.publicKey);
      }
      setChecking(false);
    });
  }, [onConnect]);

  async function handleConnect() {
    setLoading(true);
    try {
      const key = await connectWallet();
      if (key) {
        setPublicKey(key);
        onConnect?.(key);
      }
    } finally {
      setLoading(false);
    }
  }

  if (checking) {
    return (
      <div className="h-10 w-40 rounded-xl bg-dark-700 animate-pulse" />
    );
  }

  if (publicKey) {
    return (
      <div className="flex items-center gap-2 rounded-xl bg-dark-800 border border-primary-700/40 px-4 py-2">
        <span className="h-2 w-2 rounded-full bg-primary-400 animate-pulse-slow" />
        <span className="font-mono text-sm text-primary-300">
          {truncateAddress(publicKey)}
        </span>
      </div>
    );
  }

  return (
    <button
      id="wallet-connect-btn"
      onClick={handleConnect}
      disabled={loading}
      className="
        group relative overflow-hidden rounded-xl
        bg-gradient-to-r from-primary-600 to-primary-700
        px-5 py-2 text-sm font-semibold text-white
        shadow-glow transition-all duration-300
        hover:scale-105 hover:shadow-[0_0_30px_rgba(5,150,105,0.5)]
        disabled:opacity-60 disabled:cursor-not-allowed
      "
    >
      <span className="relative z-10">
        {loading ? "Connecting…" : "Connect Freighter"}
      </span>
      <div className="absolute inset-0 bg-gradient-to-r from-primary-500 to-emerald-400 opacity-0 group-hover:opacity-20 transition-opacity duration-300" />
    </button>
  );
}
