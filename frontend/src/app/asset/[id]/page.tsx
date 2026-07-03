"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { getAsset, getActiveRental, type AssetData, type RentalData, claimDeposit } from "@/lib/contract";
import { checkWalletConnection } from "@/lib/wallet";
import { formatAmount, truncateAddress, tokenLabel, canClaimDeposit } from "@/lib/utils";
import RentPanel from "@/components/RentPanel";
import ReturnPanel from "@/components/ReturnPanel";
import TransactionStatus from "@/components/TransactionStatus";
import Link from "next/link";

export default function AssetDetailsPage() {
  const { id } = useParams() as { id: string };
  const [asset, setAsset] = useState<AssetData | null>(null);
  const [activeRental, setActiveRental] = useState<RentalData | null>(null);
  const [walletKey, setWalletKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [claimStatus, setClaimStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [claimMessage, setClaimMessage] = useState("");

  const assetId = BigInt(id);

  useEffect(() => {
    async function loadData() {
      try {
        const assetData = await getAsset(assetId);
        setAsset(assetData);

        if (assetData && !assetData.available) {
          const rentalData = await getActiveRental(assetId);
          setActiveRental(rentalData);
        }

        const wallet = await checkWalletConnection();
        if (wallet.isConnected && wallet.publicKey) {
          setWalletKey(wallet.publicKey);
        }
      } catch (err) {
        console.error("Failed to load details", err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [assetId]);

  async function handleClaimDeposit() {
    if (!walletKey || !asset) return;
    setClaimStatus("loading");
    setClaimMessage("Claiming deposit…");
    try {
      const tx = await claimDeposit(walletKey, asset.id);
      setClaimStatus("success");
      setClaimMessage(`Deposit claimed! Tx: ${tx.slice(0, 12)}…`);
      // Reload page state
      setTimeout(() => window.location.reload(), 2000);
    } catch (err) {
      setClaimStatus("error");
      setClaimMessage(err instanceof Error ? err.message : "Claim failed");
    }
  }

  if (loading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 py-12">
        <div className="lg:col-span-2 h-96 rounded-2xl bg-dark-800 animate-pulse" />
        <div className="h-96 rounded-2xl bg-dark-800 animate-pulse" />
      </div>
    );
  }

  if (!asset) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <span className="text-5xl">⚠️</span>
        <h3 className="text-xl font-bold text-white">Asset not found</h3>
        <Link href="/" className="text-primary-400 hover:underline">
          ← Back to browsing
        </Link>
      </div>
    );
  }

  const label = tokenLabel(asset.token);
  const isOwner = walletKey && asset.owner.toLowerCase() === walletKey.toLowerCase();
  const isRenter = walletKey && asset.currentRenter && asset.currentRenter.toLowerCase() === walletKey.toLowerCase();

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 py-6">
      {/* Detail Column */}
      <div className="lg:col-span-2 flex flex-col gap-6">
        <div className="rounded-2xl bg-dark-800/70 border border-dark-700 p-8 backdrop-blur-sm">
          <div className="flex items-center gap-4 mb-4">
            <span className="text-6xl p-4 bg-dark-700/60 rounded-2xl">📦</span>
            <div>
              <h1 className="text-3xl font-black text-white">Gear #{asset.id.toString()}</h1>
              <p className="text-sm text-dark-400 font-mono mt-1">
                Name Hash: {asset.nameHash.slice(0, 16)}…
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6 py-6 border-t border-b border-dark-700 my-6">
            <div>
              <span className="text-xs text-dark-500 block mb-1">Daily Rate</span>
              <span className="text-2xl font-black text-white">
                {formatAmount(asset.dailyRate)} <span className="text-sm font-normal text-primary-400">{label}</span>
              </span>
            </div>
            <div>
              <span className="text-xs text-dark-500 block mb-1">Security Deposit</span>
              <span className="text-2xl font-black text-accent-400">
                {formatAmount(asset.depositAmount)} <span className="text-sm font-normal text-dark-400">{label}</span>
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-4 text-sm text-dark-300">
            <div className="flex justify-between items-center py-2 border-b border-dark-700/40">
              <span>Owner Address</span>
              <span className="font-mono text-xs">{truncateAddress(asset.owner, 12)}</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-dark-700/40">
              <span>Payment Token Contract</span>
              <span className="font-mono text-xs">{truncateAddress(asset.token, 12)}</span>
            </div>
            <div className="flex justify-between items-center py-2">
              <span>Total Completed Rentals</span>
              <span className="font-semibold text-white">{asset.totalRentals}</span>
            </div>
          </div>
        </div>

        <TransactionStatus asset={asset} />
      </div>

      {/* Action Column */}
      <div className="flex flex-col gap-6">
        {/* Wallet check */}
        {!walletKey && (
          <div className="rounded-2xl border border-dark-700 bg-dark-800/40 p-6 text-center">
            <p className="text-sm text-dark-400 mb-4">
              Connect your Freighter wallet to rent this asset, manage returns, or claim deposit.
            </p>
          </div>
        )}

        {/* Available to rent */}
        {walletKey && asset.available && !isOwner && (
          <RentPanel asset={asset} publicKey={walletKey} />
        )}

        {/* Owned by current connected user (available) */}
        {walletKey && asset.available && isOwner && (
          <div className="rounded-2xl border border-dark-700 bg-dark-800/40 p-6 text-center">
            <p className="text-sm text-dark-400 mb-3">You own this listing.</p>
            <p className="text-xs text-dark-500">It is currently listed as available for other users.</p>
          </div>
        )}

        {/* Connected user is the renter */}
        {walletKey && !asset.available && isRenter && (
          <ReturnPanel asset={asset} publicKey={walletKey} />
        )}

        {/* Connected user is the owner, currently rented */}
        {walletKey && !asset.available && isOwner && activeRental && (
          <div className="rounded-2xl bg-dark-800/70 border border-dark-700 p-6 flex flex-col gap-4">
            <h3 className="text-lg font-bold text-white">Escrow Management</h3>
            <p className="text-sm text-dark-400">
              Your asset is currently rented by <span className="font-mono text-xs text-white">{truncateAddress(activeRental.renter)}</span>.
            </p>
            <div className="bg-dark-900/60 rounded-xl p-4 border border-dark-700 flex flex-col gap-1.5 text-xs text-dark-300">
              <div className="flex justify-between">
                <span>Rental End:</span>
                <span>{new Date(Number(activeRental.end) * 1000).toLocaleDateString()}</span>
              </div>
              <div className="flex justify-between">
                <span>Buffer Expires:</span>
                <span>{new Date((Number(activeRental.end) + 86400) * 1000).toLocaleDateString()}</span>
              </div>
            </div>

            {/* Check if claim buffer passed */}
            {canClaimDeposit(activeRental.end) ? (
              <button
                onClick={handleClaimDeposit}
                disabled={claimStatus === "loading"}
                className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-500 text-sm font-bold text-white transition"
              >
                Claim Deposit (Renter Overdue)
              </button>
            ) : (
              <div className="text-xs text-red-400 bg-red-950/40 border border-red-900/40 rounded-xl p-3 text-center">
                Claim deposit only available if renter fails to return within 24h past rental end date.
              </div>
            )}

            {claimStatus !== "idle" && (
              <div className="text-xs text-dark-300 bg-dark-700 rounded-xl p-2 mt-2">
                {claimMessage}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
