"use client";

import { useEffect, useState } from "react";
import { checkWalletConnection } from "@/lib/wallet";
import ListAssetForm from "@/components/ListAssetForm";
import Link from "next/link";

export default function ListAssetPage() {
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkWalletConnection()
      .then((state) => {
        if (state.isConnected && state.publicKey) {
          setPublicKey(state.publicKey);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="max-w-xl mx-auto py-12">
        <div className="h-[400px] w-full rounded-2xl bg-dark-800 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto py-6">
      <div className="flex flex-col gap-2 mb-8 text-center">
        <h1 className="text-3xl font-black text-white">List an Asset</h1>
        <p className="text-sm text-dark-400">
          Make your equipment available for rental on the Stellar network
        </p>
      </div>

      {publicKey ? (
        <ListAssetForm publicKey={publicKey} />
      ) : (
        <div className="rounded-2xl border border-dark-800 bg-dark-900/60 p-8 text-center flex flex-col items-center gap-4">
          <span className="text-5xl">🔑</span>
          <h3 className="text-lg font-bold text-white">Wallet Connection Required</h3>
          <p className="text-sm text-dark-400 max-w-xs mx-auto">
            Please connect your Freighter wallet using the button at the top of the page
            to write list information on-chain.
          </p>
          <Link
            href="/"
            className="mt-2 text-sm text-primary-400 hover:text-primary-300 font-semibold"
          >
            ← Back to browse
          </Link>
        </div>
      )}
    </div>
  );
}
