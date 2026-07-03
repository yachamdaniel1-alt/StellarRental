# Security & Escrow Safekeeping

This document details the threat models and security mitigation strategies implemented in the StellarRental smart contracts.

---

## 1. Deposit Claim Grace Buffer

A critical attack vector in equipment rental is the **late return exploit**:
- If an owner could claim the deposit the *exact second* the rental ended, network congestion or minor delays could result in the renter losing their deposit despite returning the equipment.
- To prevent this, `RentalContract` enforces a **24-hour grace buffer** (`CLAIM_BUFFER_SECONDS = 86_400`).
- The owner can *only* invoke `claim_deposit` after `rental.end + 86_400` has passed.
- This gives the renter a reasonable window to execute the return transaction.

---

## 2. Preventing Re-entry and Unauthorized Actions

### Explicit Authorization
Every state-changing function requires cryptographic signatures verified on-chain via Soroban SDK's `require_auth()`:
- `list_asset`: Enforces `owner.require_auth()`.
- `rent_asset`: Enforces `renter.require_auth()`.
- `return_asset`: Enforces `renter.require_auth()` and checks `renter == rental.renter`.
- `claim_deposit`: Enforces `owner.require_auth()` and checks `owner == asset.owner`.

### Double Refund Guard
Once a deposit is returned or claimed, `rental.deposit_returned` is marked `true`, and the `ActiveRental` record is pruned from persistent storage. Any subsequent attempt to return or claim will fail with `Error::NotRented`.

---

## 3. Responsible Disclosure

For security issues, vulnerability reports, or exploit queries, please contact the maintainers instead of opening a public GitHub Issue.
