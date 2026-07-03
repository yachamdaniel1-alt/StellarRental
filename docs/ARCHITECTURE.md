# Architecture Design

This document details the architectural choices, state machine, and data models of StellarRental.

---

## 1. Upfront Fee-on-Start Model

To resolve peer trust issues in a decentralized rental market, we implement a **Fee-on-Start** model.

### Centralized vs. Decentralized Risk
In a traditional centralized system:
- The renter pays a platform.
- The platform holds the funds.
- If a dispute arises, the platform acts as an arbitrator.

In a pure decentralized contract:
- If the renter paid *on return*, a malicious owner could reject the return (refuse to sign / coordinate receipt) to accumulate late fees or hold the deposit hostage.
- Therefore, we split the cashflow:
  1. **Rental Fee** is transferred from the renter directly to the owner *immediately* when `rent_asset` is triggered. The owner is paid upfront for the requested lease duration.
  2. **Security Deposit** is transferred from the renter and locked in the **escrow balance** of the `RentalContract`.

---

## 2. On-Chain Deposit Escrow State Machine

```
              ┌──────────────┐
              │  (Listed)    │
              │  Available   │◄───────────────────────┐
              └──────┬───────┘                        │
                     │                                │
                     │ rent_asset()                   │ return_asset()
                     ▼                                │ (Refunds deposit)
              ┌──────────────┐                        │
              │   (Rented)   │────────────────────────┘
              │ Unavailable  │
              └──────┬───────┘
                     │
                     │ (Past End Date + Buffer)
                     │ claim_deposit()
                     ▼
              ┌──────────────┐
              │   Claimed    │
              │  Available   │
              └──────────────┘
```

1. **Available (Listed)**: The asset has been stored using a unique sequential index counter. `available = true`, `current_renter = None`, `rental_end = None`.
2. **Rented**: Renter books the asset. `available = false`, `current_renter = Some(renter)`, `rental_end = Some(end_timestamp)`.
3. **Returned**: Renter calls `return_asset`. The contract transfers the deposit amount from the contract's address back to the renter. The asset availability resets to `true`, and the active rental record is deleted to clean storage.
4. **Claimed**: If `rental_end + Buffer` has passed, the owner can call `claim_deposit`. The contract transfers the deposit to the owner. The asset availability resets to `true` so the owner can list or delist it.

---

## 3. Client-Side Hashing (`name_hash`)

To minimize on-chain storage footprint and optimize fee execution:
- Storing variable length strings on-chain consumes substantial bytes.
- StellarRental utilizes `BytesN<32>` to store the asset's name.
- The frontend hashes the human-readable name using SHA-256 before invocation:
  ```ts
  const nameHashHex = await hashAssetName("Canon EOS R5");
  // Bytes on chain = 32 bytes constant
  ```

---

## 4. Storage & TTL Strategy

Soroban requires resource fees for keeping ledger entries alive. We utilize **Persistent Storage** for Assets and Rental data and optimize TTL:
- On every access (`get_asset`, `rent_asset`, etc.), the contract bumps the TTL for that record.
- Asset entries are bumped by 30 days (`17,280` ledgers * 30).
- Rental entries are bumped by 7 days.
