"use client";

import type { AssetData } from "@/lib/contract";
import { formatAmount, tokenLabel, truncateAddress } from "@/lib/utils";

interface TransactionStatusProps {
  asset: AssetData;
}

export default function TransactionStatus({ asset }: TransactionStatusProps) {
  const label = tokenLabel(asset.token);

  if (asset.available) {
    return (
      <div className="rounded-2xl border border-primary-800/40 bg-primary-950/40 p-6 flex flex-col gap-2">
        <h4 className="text-sm font-bold text-primary-400 flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-primary-400 animate-pulse" />
          Asset Available
        </h4>
        <p className="text-xs text-dark-400">
          This asset is currently open for booking. A daily rate of{" "}
          <span className="font-semibold text-white">
            {formatAmount(asset.dailyRate)} {label}
          </span>{" "}
          and a security deposit of{" "}
          <span className="font-semibold text-white">
            {formatAmount(asset.depositAmount)} {label}
          </span>{" "}
          will be charged upon starting a rental.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-dark-700 bg-dark-800/50 p-6 flex flex-col gap-3">
      <h4 className="text-sm font-bold text-dark-400 flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-full bg-dark-500" />
        Asset Occupied
      </h4>
      <div className="flex flex-col gap-1.5 text-xs">
        <div className="flex justify-between">
          <span className="text-dark-500">Rented By:</span>
          <span className="font-mono text-white">
            {asset.currentRenter ? truncateAddress(asset.currentRenter) : "N/A"}
          </span>
        </div>
        {asset.rentalEnd && (
          <div className="flex justify-between">
            <span className="text-dark-500">Scheduled End:</span>
            <span className="font-semibold text-white">
              {new Date(Number(asset.rentalEnd) * 1000).toLocaleString("en-US", {
                year: "numeric",
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
