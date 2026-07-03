# StellarRental

StellarRental is a decentralized, peer-to-peer equipment and asset rental marketplace built on Stellar Soroban with trustless on-chain deposit escrow.

---

## 💡 Problem Solved

P2P renting of physical goods (cameras, drones, construction tools, vehicles) traditionally relies on centralized intermediates taking massive commission cuts (20-30%) and holding deposits.

StellarRental offers a peer-to-peer alternative:
- **Zero Commission**: Direct peer cashflow.
- **Deposit Escrow**: Renter locks security deposit in the smart contract escrow.
- **Fee-on-Start Protection**: Renter pays rental fees upfront to prevent the owner from blocking returns.

### Difference from StellarRent
While **StellarRent** targets real-estate properties, **StellarRental** is designed for physical equipment rentals with active returns, short-term lease durations, and automated escrow deposit settlement.

---

## ⚙️ State Machine Diagram

```
         ( list_asset )
               │
               ▼
       ┌───────────────┐
       │   Available   │◄───────────────────────┐
       └───────┬───────┘                        │
               │                                │
               │ rent_asset()                   │ return_asset()
               ▼                                │ (Refunds deposit)
       ┌───────────────┐                        │
       │    Rented     │────────────────────────┘
       └───────┬───────┘
               │
               │ (Past End Date + 24h Grace)
               │ claim_deposit()
               ▼
       ┌───────────────┐
       │ Deposit Claim │
       │   (Closed)    │
       └───────────────┘
```

---

## 📖 API Reference

| Function | Type | Signer | Details |
| :--- | :--- | :--- | :--- |
| `list_asset` | Write | Owner | Lists new asset; returns unique ID |
| `rent_asset` | Write | Renter | Charges renter; pays owner fee; locks deposit in contract |
| `return_asset` | Write | Renter | Settles rental; returns deposit to renter |
| `claim_deposit` | Write | Owner | Claims deposit after end timestamp + 24h grace window |
| `delist_asset` | Write | Owner | Disables listing (fails if currently rented) |
| `get_asset` | Read | None | Fetches asset details |
| `get_all_assets` | Read | None | Fetches all listed assets |

---

## 🛠️ Getting Started

### 1. Build and Run Smart Contract Tests
```bash
cargo test
```

### 2. Deploy to Testnet
```bash
./scripts/deploy_testnet.sh
```
This script compiles the smart contract, optimizes the WASM output, deploys it to the Stellar testnet, and writes the environment variables directly to `frontend/.env.local`.

### 3. Start Frontend App
```bash
cd frontend
npm install
npm run dev
```

---

## 📄 License
This project is licensed under the MIT License.
