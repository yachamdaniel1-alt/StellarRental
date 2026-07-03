import AssetGrid from "@/components/AssetGrid";
import Link from "next/link";

export const metadata = {
  title: "StellarRental — P2P Equipment & Asset Rentals",
  description:
    "Decentralized equipment and physical asset rentals with on-chain deposit escrow built on Stellar Soroban.",
};

export default function HomePage() {
  return (
    <div className="flex flex-col gap-10">
      {/* Hero Section */}
      <section className="relative rounded-3xl bg-hero-pattern p-8 sm:p-12 overflow-hidden border border-primary-900/30">
        <div className="relative z-10 max-w-2xl flex flex-col gap-4">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-primary-950/60 text-primary-400 border border-primary-800/40 w-fit">
            🚀 Powered by Stellar Soroban
          </span>
          <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-white leading-tight">
            Rent Anything. <br />
            Trustlessly.
          </h1>
          <p className="text-dark-300 text-sm sm:text-base leading-relaxed">
            The decentralized peer-to-peer marketplace for cameras, tools, electronics,
            and event gear. Zero high platform commissions. Locked security deposits in
            escrow protect renter and owner alike.
          </p>
          <div className="flex items-center gap-4 mt-2">
            <Link
              href="/list"
              className="
                px-5 py-3 rounded-xl bg-primary-600 font-semibold text-sm text-white
                shadow-glow hover:bg-primary-500 hover:scale-[1.02] transition-all
              "
            >
              List Your Gear
            </Link>
            <a
              href="#assets"
              className="px-5 py-3 rounded-xl bg-dark-800/80 border border-dark-600 font-semibold text-sm text-dark-200 hover:bg-dark-700 transition-all"
            >
              Browse Gear
            </a>
          </div>
        </div>

        {/* Decorative backdrop elements */}
        <div className="absolute right-0 bottom-0 top-0 w-1/3 bg-gradient-to-l from-primary-500/10 to-transparent blur-3xl pointer-events-none" />
      </section>

      {/* Grid Header */}
      <section id="assets" className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h2 className="text-2xl font-black text-white">Marketplace Gear</h2>
            <p className="text-sm text-dark-400">Available gear listed across the network</p>
          </div>
        </div>

        {/* Assets Grid */}
        <AssetGrid />
      </section>
    </div>
  );
}
