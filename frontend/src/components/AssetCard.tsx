"use client";

import Link from "next/link";
import type { AssetData } from "@/lib/contract";
import { formatAmount, truncateAddress, tokenLabel } from "@/lib/utils";

interface AssetCardProps {
  asset: AssetData;
  /** Emoji icon to display (assigned deterministically by id) */
  icon?: string;
}

const ICONS = ["📷", "🔧", "🚗", "💻", "🎥", "🎸", "🔬", "🚁", "⛵", "🎮"];

function getIcon(id: bigint): string {
  return ICONS[Number(id) % ICONS.length];
}

export default function AssetCard({ asset, icon }: AssetCardProps) {
  const displayIcon = icon ?? getIcon(asset.id);
  const rate = formatAmount(asset.dailyRate.toString());
  const deposit = formatAmount(asset.depositAmount.toString());
  const label = tokenLabel(asset.token);

  return (
    <Link
      href={`/asset/${asset.id}`}
      id={`asset-card-${asset.id}`}
      className="
        group relative flex flex-col rounded-2xl overflow-hidden
        bg-dark-800/70 border border-dark-700
        backdrop-blur-sm transition-all duration-300
        hover:border-primary-600/60 hover:shadow-glow hover:-translate-y-1
        cursor-pointer
      "
    >
      {/* Header */}
      <div className="relative bg-gradient-to-br from-dark-700 to-dark-800 p-6 flex items-center justify-between">
        <span className="text-5xl select-none">{displayIcon}</span>
        <span
          className={`
            px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wide
            ${
              asset.available
                ? "bg-primary-900/60 text-primary-300 border border-primary-700/40"
                : "bg-dark-700 text-dark-400 border border-dark-600"
            }
          `}
        >
          {asset.available ? "Available" : "Rented"}
        </span>
        {/* Shimmer on hover */}
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 -translate-x-full group-hover:translate-x-full transform" />
      </div>

      {/* Body */}
      <div className="flex flex-col gap-3 p-5 flex-1">
        <div className="text-xs font-mono text-dark-400 truncate">
          Owner: {truncateAddress(asset.owner)}
        </div>

        <div className="flex items-end justify-between mt-auto pt-3 border-t border-dark-700">
          <div>
            <p className="text-xs text-dark-400 mb-1">Daily Rate</p>
            <p className="text-xl font-bold text-white">
              {rate}{" "}
              <span className="text-sm font-normal text-primary-400">{label}</span>
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-dark-400 mb-1">Deposit</p>
            <p className="text-lg font-semibold text-accent-400">
              {deposit} <span className="text-xs text-dark-400">{label}</span>
            </p>
          </div>
        </div>

        {/* Total rentals badge */}
        <div className="flex items-center gap-1 mt-1">
          <span className="text-xs text-dark-500">
            {asset.totalRentals} rental{asset.totalRentals !== 1 ? "s" : ""} completed
          </span>
        </div>
      </div>

      {/* Bottom CTA */}
      <div className="px-5 pb-5">
        <div
          className={`
            w-full text-center py-2.5 rounded-xl text-sm font-semibold transition-all duration-200
            ${
              asset.available
                ? "bg-primary-600/20 text-primary-300 border border-primary-600/40 group-hover:bg-primary-600 group-hover:text-white"
                : "bg-dark-700 text-dark-500 border border-dark-600 cursor-not-allowed"
            }
          `}
        >
          {asset.available ? "View & Rent →" : "Currently Rented"}
        </div>
      </div>
    </Link>
  );
}
