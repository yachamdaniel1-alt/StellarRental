"use client";

import "@/app/globals.css";
import Link from "next/link";
import { useState } from "react";
import WalletConnect from "@/components/WalletConnect";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const [walletKey, setWalletKey] = useState<string | null>(null);

  return (
    <html lang="en" className="dark">
      <body className="bg-dark-950 text-white min-height-screen flex flex-col font-sans antialiased selection:bg-primary-600/30">
        {/* Navigation */}
        <header className="sticky top-0 z-50 w-full border-b border-dark-800 bg-dark-950/80 backdrop-blur-md">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2">
              <span className="text-2xl select-none">⛺</span>
              <span className="font-extrabold text-lg tracking-tight bg-gradient-to-r from-primary-400 to-emerald-300 bg-clip-text text-transparent">
                StellarRental
              </span>
            </Link>

            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-dark-300">
              <Link href="/" className="hover:text-primary-400 transition-colors">
                Browse Assets
              </Link>
              <Link href="/list" className="hover:text-primary-400 transition-colors">
                List Asset
              </Link>
              <Link href="/my-rentals" className="hover:text-primary-400 transition-colors">
                My Rentals
              </Link>
            </nav>

            <div className="flex items-center gap-4">
              <WalletConnect onConnect={setWalletKey} />
            </div>
          </div>
        </header>

        {/* Global Wallet context key tracker to simplify child routing */}
        <main className="flex-grow max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {children}
        </main>

        <footer className="border-t border-dark-800 bg-dark-950 py-8">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-xs text-dark-500">
              © {new Date().getFullYear()} StellarRental. Decentralized equipment rentals.
            </p>
            <div className="flex gap-6 text-xs text-dark-500">
              <a href="/#" className="hover:text-dark-300">
                Docs
              </a>
              <a href="/#" className="hover:text-dark-300">
                Security
              </a>
              <a href="/#" className="hover:text-dark-300">
                License
              </a>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
