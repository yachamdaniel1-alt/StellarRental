#![no_std]

mod errors;
mod storage;
mod types;

#[cfg(test)]
mod test;

use soroban_sdk::{contract, contractimpl, symbol_short, token, Address, BytesN, Env, Vec};

use errors::Error;
use storage::{
    append_asset_id, load_asset, load_asset_list, load_rental, next_id, remove_rental, save_asset,
    save_rental,
};
use types::{Asset, Rental};

/// Number of seconds added to `rental_end` before the owner can call
/// `claim_deposit`.  This gives the renter a 24-hour grace window to return
/// the asset even after the official end time.
///
/// See `docs/SECURITY.md` for the security rationale.
pub const CLAIM_BUFFER_SECONDS: u64 = 86_400; // 24 hours

#[contract]
pub struct RentalContract;

#[contractimpl]
impl RentalContract {
    // ── Listing ───────────────────────────────────────────────────────────────

    /// List a new asset available for rent.
    ///
    /// # Arguments
    /// * `owner`          – The asset owner; must sign the transaction.
    /// * `name_hash`      – SHA-256 hash of the asset name (computed client-side).
    /// * `token`          – Token contract used for payments (USDC / XLM wrapper).
    /// * `daily_rate`     – Cost per day in the smallest token unit.
    /// * `deposit_amount` – Security deposit held in escrow per rental.
    ///
    /// # Returns
    /// The auto-assigned asset id.
    pub fn list_asset(
        env: Env,
        owner: Address,
        name_hash: BytesN<32>,
        token: Address,
        daily_rate: i128,
        deposit_amount: i128,
    ) -> Result<u64, Error> {
        owner.require_auth();

        if daily_rate <= 0 {
            return Err(Error::InvalidRate);
        }
        if deposit_amount <= 0 {
            return Err(Error::InvalidRate);
        }

        let id = next_id(&env);

        let asset = Asset {
            id,
            owner,
            name_hash,
            token,
            daily_rate,
            deposit_amount,
            available: true,
            current_renter: None,
            rental_end: None,
            total_rentals: 0,
        };

        save_asset(&env, &asset);
        append_asset_id(&env, id);

        env.events()
            .publish((symbol_short!("rental"), symbol_short!("listed")), id);

        Ok(id)
    }

    // ── Renting ───────────────────────────────────────────────────────────────

    /// Rent an available asset for a given number of days.
    ///
    /// The total rental fee is transferred to the owner **immediately** so that
    /// the owner cannot withhold a return to hold the deposit hostage.
    /// The security deposit is held in this contract as escrow until
    /// `return_asset` or `claim_deposit` is called.
    pub fn rent_asset(
        env: Env,
        renter: Address,
        asset_id: u64,
        rental_days: u32,
    ) -> Result<(), Error> {
        renter.require_auth();

        if rental_days == 0 {
            return Err(Error::InvalidPeriod);
        }

        let mut asset = load_asset(&env, asset_id).ok_or(Error::NotFound)?;

        if !asset.available {
            return Err(Error::NotAvailable);
        }
        if asset.owner == renter {
            return Err(Error::Unauthorized);
        }

        let total_rental_fee = asset.daily_rate * i128::from(rental_days);
        let deposit_amount = asset.deposit_amount;
        let total_charge = total_rental_fee + deposit_amount;

        let token_client = token::TokenClient::new(&env, &asset.token);
        let contract_address = env.current_contract_address();

        // Pull total charge (fee + deposit) from renter into the contract.
        token_client.transfer(&renter, &contract_address, &total_charge);

        // Immediately forward the rental fee to the owner.
        token_client.transfer(&contract_address, &asset.owner, &total_rental_fee);

        let now = env.ledger().timestamp();
        // rental_end is computed as current time + (days * 86_400 seconds/day).
        let rental_end = now + u64::from(rental_days) * 86_400;

        let rental = Rental {
            asset_id,
            renter: renter.clone(),
            start: now,
            end: rental_end,
            daily_rate: asset.daily_rate,
            deposit_amount,
            total_rental_fee,
            deposit_returned: false,
        };

        save_rental(&env, &rental);

        asset.available = false;
        asset.current_renter = Some(renter);
        asset.rental_end = Some(rental_end);
        save_asset(&env, &asset);

        env.events().publish(
            (symbol_short!("rental"), symbol_short!("started")),
            asset_id,
        );

        Ok(())
    }

    // ── Returning ─────────────────────────────────────────────────────────────

    /// Return the asset and release the escrowed deposit back to the renter.
    ///
    /// Can be called at any time by the renter — even before the rental period
    /// ends — enabling early returns.
    pub fn return_asset(env: Env, renter: Address, asset_id: u64) -> Result<(), Error> {
        renter.require_auth();

        let mut rental = load_rental(&env, asset_id).ok_or(Error::NotRented)?;

        if rental.renter != renter {
            return Err(Error::Unauthorized);
        }
        if rental.deposit_returned {
            return Err(Error::AlreadyReturned);
        }

        let mut asset = load_asset(&env, asset_id).ok_or(Error::NotFound)?;

        let token_client = token::TokenClient::new(&env, &asset.token);
        let contract_address = env.current_contract_address();

        // Release deposit back to the renter.
        token_client.transfer(&contract_address, &renter, &rental.deposit_amount);

        asset.available = true;
        asset.current_renter = None;
        asset.rental_end = None;
        asset.total_rentals += 1;
        save_asset(&env, &asset);

        rental.deposit_returned = true;
        save_rental(&env, &rental);
        // Remove the active rental record now that it is settled.
        remove_rental(&env, asset_id);

        env.events().publish(
            (symbol_short!("rental"), symbol_short!("returned")),
            asset_id,
        );

        Ok(())
    }

    // ── Deposit claim ─────────────────────────────────────────────────────────

    /// Claim the escrowed deposit after the rental period has expired (plus the
    /// 24-hour grace buffer), for cases where the renter did not return the asset.
    ///
    /// Only the owner may call this function, and only after the buffer window.
    pub fn claim_deposit(env: Env, owner: Address, asset_id: u64) -> Result<(), Error> {
        owner.require_auth();

        let mut asset = load_asset(&env, asset_id).ok_or(Error::NotFound)?;

        if asset.owner != owner {
            return Err(Error::Unauthorized);
        }

        let mut rental = load_rental(&env, asset_id).ok_or(Error::NotRented)?;

        if rental.deposit_returned {
            return Err(Error::AlreadyReturned);
        }

        let now = env.ledger().timestamp();
        let claim_allowed_after = rental.end + CLAIM_BUFFER_SECONDS;

        if now < claim_allowed_after {
            return Err(Error::RentalActive);
        }

        let token_client = token::TokenClient::new(&env, &asset.token);
        let contract_address = env.current_contract_address();

        // Transfer deposit to the owner as compensation for non-return / damage.
        token_client.transfer(&contract_address, &owner, &rental.deposit_amount);

        asset.available = true;
        asset.current_renter = None;
        asset.rental_end = None;
        asset.total_rentals += 1;
        save_asset(&env, &asset);

        rental.deposit_returned = true;
        save_rental(&env, &rental);
        remove_rental(&env, asset_id);

        env.events().publish(
            (symbol_short!("rental"), symbol_short!("claimed")),
            asset_id,
        );

        Ok(())
    }

    // ── Delisting ─────────────────────────────────────────────────────────────

    /// Delist an asset so it no longer appears as available.
    ///
    /// Fails if the asset is currently rented.
    pub fn delist_asset(env: Env, owner: Address, asset_id: u64) -> Result<(), Error> {
        owner.require_auth();

        let mut asset = load_asset(&env, asset_id).ok_or(Error::NotFound)?;

        if asset.owner != owner {
            return Err(Error::Unauthorized);
        }
        if !asset.available {
            return Err(Error::RentalActive);
        }

        asset.available = false;
        save_asset(&env, &asset);

        env.events().publish(
            (symbol_short!("rental"), symbol_short!("dlisted")),
            asset_id,
        );

        Ok(())
    }

    // ── Read-only queries ─────────────────────────────────────────────────────

    /// Fetch a single asset by id.
    pub fn get_asset(env: Env, id: u64) -> Result<Asset, Error> {
        load_asset(&env, id).ok_or(Error::NotFound)
    }

    /// Fetch all listed assets (including unavailable ones).
    pub fn get_all_assets(env: Env) -> Vec<Asset> {
        let ids = load_asset_list(&env);
        let mut assets: Vec<Asset> = Vec::new(&env);
        for id in ids.iter() {
            if let Some(asset) = load_asset(&env, id) {
                assets.push_back(asset);
            }
        }
        assets
    }

    /// Fetch the active rental record for a given asset.
    pub fn get_active_rental(env: Env, asset_id: u64) -> Result<Rental, Error> {
        load_rental(&env, asset_id).ok_or(Error::NotRented)
    }
}
