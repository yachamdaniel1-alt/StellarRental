"use client";

import { useEffect, useState } from "react";
import { checkWalletConnection } from "@/lib/wallet";
import { getAllAssets, type AssetData } from "@/lib/contract";
import AssetCard from "@/components/AssetCard";
import Link from "next/link";

export default function MyRentalsPage() {
  const [walletKey, setWalletKey] = useState<string | null>(null);
  const [ownedAssets, setOwnedAssets] = useState<AssetData[]>([]);
  const [rentedAssets, setRentedAssets] = useState<AssetData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const wallet = await checkWalletConnection();
        if (wallet.isConnected && wallet.publicKey) {
          const key = wallet.publicKey;
          setWalletKey(key);

          const all = await getAllAssets();
          
          const owned = all.filter((a) => a.owner.toLowerCase() === key.toLowerCase());
          const rented = all.filter(
            (a) => a.currentRenter && a.currentRenter.toLowerCase() === key.toLowerCase()
          );

          setOwnedAssets(owned);
          setRentedAssets(rented);
        }
      } catch (err) {
        console.error("Failed to load user rentals", err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col gap-8 py-12">
        <div className="h-48 w-full rounded-2xl bg-dark-800 animate-pulse" />
        <div className="h-48 w-full rounded-2xl bg-dark-800 animate-pulse" />
      </div>
    );
  }

  if (!walletKey) {
    return (
      <div className="max-w-md mx-auto py-24 text-center">
        <span className="text-5xl">🔑</span>
        <h2 className="text-xl font-bold text-white mt-4">Wallet Connection Required</h2>
        <p className="text-sm text-dark-400 mt-2 mb-6">
          Please connect your Freighter wallet to view your owned listings and rented gear.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-12 py-6">
      {/* Rented Items */}
      <section className="flex flex-col gap-6">
        <div>
          <h2 className="text-2xl font-black text-white">Gear You Are Renting</h2>
          <p className="text-sm text-dark-400">Active bookings that require return on-chain</p>
        </div>

        {rentedAssets.length === 0 ? (
          <div className="rounded-2xl border border-dark-800 bg-dark-900/40 p-12 text-center">
            <p className="text-sm text-dark-400 mb-4">You are not currently renting any assets.</p>
            <Link
              href="/"
              className="px-4 py-2 rounded-xl bg-primary-600 hover:bg-primary-500 text-sm font-semibold text-white inline-block transition"
            >
              Browse Gear
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {rentedAssets.map((asset) => (
              <AssetCard key={asset.id.toString()} asset={asset} />
            ))}
          </div>
        )}
      </section>

      {/* Owned Items */}
      <section className="flex flex-col gap-6">
        <div>
          <h2 className="text-2xl font-black text-white">Your Listed Gear</h2>
          <p className="text-sm text-dark-400">Assets you listed on the network</p>
        </div>

        {ownedAssets.length === 0 ? (
          <div className="rounded-2xl border border-dark-800 bg-dark-900/40 p-12 text-center">
            <p className="text-sm text-dark-400 mb-4">You have not listed any assets yet.</p>
            <Link
              href="/list"
              className="px-4 py-2 rounded-xl bg-primary-600 hover:bg-primary-500 text-sm font-semibold text-white inline-block transition"
            >
              List an Asset
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {ownedAssets.map((asset) => (
              <AssetCard key={asset.id.toString()} asset={asset} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
