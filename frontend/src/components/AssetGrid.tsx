"use client";

import { useState, useEffect } from "react";
import AssetCard from "./AssetCard";
import { getAllAssets, type AssetData } from "@/lib/contract";

interface AssetGridProps {
  filterAvailable?: boolean;
}

export default function AssetGrid({ filterAvailable }: AssetGridProps) {
  const [assets, setAssets] = useState<AssetData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getAllAssets()
      .then((all) => {
        setAssets(filterAvailable ? all.filter((a) => a.available) : all);
      })
      .catch((e: unknown) => {
        setError(e instanceof Error ? e.message : "Failed to load assets");
      })
      .finally(() => setLoading(false));
  }, [filterAvailable]);

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="rounded-2xl bg-dark-800/70 border border-dark-700 h-72 animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <span className="text-5xl">⚠️</span>
        <p className="text-dark-400 text-center max-w-sm">{error}</p>
        <button
          onClick={() => window.location.reload()}
          className="px-4 py-2 rounded-xl bg-dark-700 text-dark-300 text-sm hover:bg-dark-600 transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  if (assets.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <span className="text-6xl">📦</span>
        <h3 className="text-xl font-semibold text-dark-300">No assets yet</h3>
        <p className="text-dark-500 text-center max-w-sm">
          Be the first to list an asset on StellarRental.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 animate-fade-in">
      {assets.map((asset) => (
        <AssetCard key={asset.id.toString()} asset={asset} />
      ))}
    </div>
  );
}
