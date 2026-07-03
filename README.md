# StellarRental — Decentralized P2P Equipment & Asset Rental Protocol

A production-grade, non-custodial peer-to-peer equipment and asset rental protocol built on Stellar's Soroban smart contract platform. Enables secure, trustless renting of physical goods (cameras, drones, construction tools, vehicles) directly on-chain — without centralized intermediaries, high commission cuts, or pre-authorized transaction arrays.

---

## Architecture

StellarRental consists of three key components:
* **Smart Contract** — `RentalContract` written in Rust/Soroban, managing assets, rentals, deposit escrows, returns, and grace-period claims. Uses persistent storage with optimized TTL management and emits structured contract events.
* **Frontend** — Next.js 14 App Router + Freighter Wallet integration + Tailwind CSS for a sleek, responsive peer-to-peer marketplace UI.
* **Build & Deploy** — Automated testnet setup and helper invocation scripts for easy CLI-based testing and deployment.

### System Flow

```
+------------------+        +---------------------+        +----------------+
|     Renter       |        |        Owner        |        | Optional       |
|  (Freighter)     |<------>|    (Asset Owner)    |<------>| Backend/Indexer|
+--------+---------+  Web   +----------+-----------+  API   +--------+-------+
         |                       Web                         |    ^
         |                        |                         |    |
         v                        v                         |    |
+--------+--------+        +--------+--------+               |    |
         |                                                               |
         | contract ops                                                  |
         v                                                               |
+--------+--------+                                                      |
| Soroban Contract |-----------------------------------------------------+
| list_asset()    |
| rent_asset()     |
| return_asset()   |
| claim_deposit()  |
+--------+--------+
         |
         v
+--------+--------+
| Soroban Ledger   |
| + PersistentStore|
| + SEP-41 Token   |
+------------------+
```

### Flow Summary
1. **Listing**: Owners list assets using `list_asset` after hashing the asset name client-side (`name_hash` using SHA-256) to optimize on-chain storage.
2. **Renting**: Renters sign transaction via Freighter. `rent_asset` performs an upfront **Fee-on-Start** split: the rental fee is immediately forwarded to the owner (preventing return withholding exploits), while the security deposit is locked in the contract's escrow address.
3. **Returning**: The renter can trigger `return_asset` at any time, returning the asset to `available` state and refunding the security deposit from the escrow contract to the renter.
4. **Claiming**: If the renter fails to return the asset by the rental end time plus a **24-hour grace buffer**, the owner can trigger `claim_deposit` to claim the locked security deposit.

---

## Quick Start (Testnet Demo — ~5 minutes)

Get StellarRental running on Stellar testnet from a clean machine.

### 1. Install Prerequisites

```bash
# Rust + wasm target
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
rustup target add wasm32-unknown-unknown

# Stellar CLI (v21.x or higher)
cargo install --locked stellar-cli --features opt

# Node.js ≥ 18
# Install Freighter extension for Chrome/Brave/Firefox
```

### 2. Build the Contract

```bash
# Compile and build the contract
stellar contract build
```

### 3. Deploy to Testnet

```bash
# Deploy to testnet and write environment variables to frontend/.env.local
./scripts/deploy_testnet.sh
```

### 4. Configure and Start the Frontend

```bash
cd frontend
# Install dependencies
npm install

# Start the dev server
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser. Configure your Freighter extension to **Testnet** and fund it via Friendbot.

---

## Prerequisites

| Tool | Version | Install |
| :--- | :--- | :--- |
| **Rust** | stable | [rustup.rs](https://rustup.rs) |
| **wasm32 Target** | — | `rustup target add wasm32-unknown-unknown` |
| **Stellar CLI** | ≥ 21.x | [stellar-cli](https://developers.stellar.org/docs/tools/stellar-cli) |
| **Node.js** | ≥ 18.x | [nodejs.org](https://nodejs.org) |
| **Freighter Extension** | latest | [freighter.app](https://www.freighter.app) |

---

## Smart Contract

The core contract is located in `contracts/rental`.

### Build
To compile the Soroban contract:
```bash
stellar contract build
```
This produces the compiled WASM file at `target/wasm32-unknown-unknown/release/stellar_rental.wasm`.

### Test
Run unit tests, lifecycle tests, and error checks:
```bash
cargo test
```

---

## Deployment

### Testnet Deploy Script
Run the automated deployment script:
```bash
./scripts/deploy_testnet.sh
```
This script will:
1. Generate/reuse a deployer keypair (`stellar-rental-deployer`).
2. Build and optimize the contract WASM.
3. Deploy the contract to Stellar Testnet.
4. Auto-generate the `frontend/.env.local` config file.

---

## Frontend Integration

1. **Install Freighter Wallet**:
   * Get Freighter from [freighter.app](https://www.freighter.app).
   * Toggle to **Testnet** in the top right network selector.
   * Fund your testnet account using the Friendbot button.

2. **Run Development Server**:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   * Open `http://localhost:3000`.
   * Switch Freighter to the matching network defined in `NEXT_PUBLIC_NETWORK_PASSPHRASE`.

3. **Build for Production**:
   ```bash
   cd frontend
   npm run build
   npm run start
   ```

---

## Contract Entry Points

| Function | Signer | Arguments | Description |
| :--- | :--- | :--- | :--- |
| `list_asset` | `owner` | `owner`, `name_hash`, `token`, `daily_rate`, `deposit_amount` | Lists a new asset. Generates a unique sequential asset ID. |
| `rent_asset` | `renter` | `renter`, `asset_id`, `rental_days` | Initiates rental. Immediately transfers rental fee to owner and locks security deposit in contract escrow. |
| `return_asset` | `renter` | `renter`, `asset_id` | Ends the rental, returns the asset to available state, and refunds the escrowed deposit to the renter. |
| `claim_deposit` | `owner` | `owner`, `asset_id` | Claims the escrowed deposit if the asset has not been returned after the rental duration + 24-hour grace window. |
| `delist_asset` | `owner` | `owner`, `asset_id` | Delists an asset. Fails if the asset is currently rented. |
| `get_asset` | None | `id` | Read-only. Fetches details of a specific asset. |
| `get_all_assets` | None | None | Read-only. Fetches all listed assets. |
| `get_active_rental`| None | `asset_id` | Read-only. Fetches active rental info for the specified asset. |

---

## Events Emitted

StellarRental emits structured events for indexers and off-chain sync:

| Event Topic 1 | Event Topic 2 | Value | Trigger |
| :--- | :--- | :--- | :--- |
| `rental` | `listed` | `asset_id: u64` | `list_asset` success |
| `rental` | `started` | `asset_id: u64` | `rent_asset` success |
| `rental` | `returned` | `asset_id: u64` | `return_asset` success |
| `rental` | `claimed` | `asset_id: u64` | `claim_deposit` success |
| `rental` | `dlisted` | `asset_id: u64` | `delist_asset` success |

---

## Error Codes

| Code | Name | Trigger |
| :--- | :--- | :--- |
| `1` | `NotFound` | Asset or rental record does not exist. |
| `2` | `Unauthorized` | Cryptographic authorization (`require_auth`) check failed. |
| `3` | `NotAvailable` | Asset is currently rented or delisted. |
| `4` | `InvalidPeriod` | Rent period supplied is zero days. |
| `5` | `InvalidRate` | Daily rate or deposit amount is zero or negative. |
| `6` | `NotRented` | No active rental exists for the given asset. |
| `7` | `RentalActive` | Action failed because the asset is still rented or the 24-hour grace window hasn't expired. |
| `8` | `AlreadyReturned` | Deposit has already been returned or claimed. |

---

## Security Model

* **Non-Custodial Escrow**: The contract does not hold rental fees. Escrowed deposits are locked securely in the contract address and settled directly back to the renter (on return) or to the owner (on late claim).
* **Fee-on-Start Protocol**: Solves the "withheld return" exploit where malicious owners reject returns to extract late fees. The renter pays rental fees upfront directly to the owner.
* **Grace Buffer**: A 24-hour grace window (`CLAIM_BUFFER_SECONDS = 86_400`) prevents owners from claiming deposits the exact second a rental ends, protecting renters from network delays or timezone issues.
* **Storage and TTL Bumping**: Implements Soroban's persistent storage state strategy, automatically bumping entry TTLs (30 days for Assets, 7 days for active Rentals) on every state-changing invocation to avoid data eviction.

---

## Contributing

We welcome community contributions! Please ensure tests pass and lint checks run cleanly before submitting PRs.

```bash
# Run contract tests
cargo test

# Run frontend type check and linter
cd frontend
npm run type-check
npm run lint
```

---

## License

This project is licensed under the MIT License. See [LICENSE](file:///Users/admin/Desktop/YATCHAM/StellarRental/LICENSE) for details.
