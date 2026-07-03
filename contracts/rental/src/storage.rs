use soroban_sdk::{Env, Vec};

use crate::types::{Asset, DataKey, Rental};

// ── TTL constants (in ledgers) ────────────────────────────────────────────────
/// Bump asset storage by 30 days on every access (≈ 17,280 ledgers at 5 s/ledger).
pub const ASSET_TTL_BUMP: u32 = 17_280 * 30;
/// Bump rental storage by 7 days on every access.
pub const RENTAL_TTL_BUMP: u32 = 17_280 * 7;

// ── Asset storage ─────────────────────────────────────────────────────────────

pub fn load_asset(env: &Env, id: u64) -> Option<Asset> {
    let key = DataKey::Asset(id);
    let result = env.storage().persistent().get::<DataKey, Asset>(&key);
    if result.is_some() {
        env.storage()
            .persistent()
            .extend_ttl(&key, ASSET_TTL_BUMP, ASSET_TTL_BUMP);
    }
    result
}

pub fn save_asset(env: &Env, asset: &Asset) {
    let key = DataKey::Asset(asset.id);
    env.storage().persistent().set(&key, asset);
    env.storage()
        .persistent()
        .extend_ttl(&key, ASSET_TTL_BUMP, ASSET_TTL_BUMP);
}

// ── Asset list ────────────────────────────────────────────────────────────────

pub fn load_asset_list(env: &Env) -> Vec<u64> {
    env.storage()
        .persistent()
        .get::<DataKey, Vec<u64>>(&DataKey::AssetList)
        .unwrap_or_else(|| Vec::new(env))
}

pub fn save_asset_list(env: &Env, list: &Vec<u64>) {
    env.storage().persistent().set(&DataKey::AssetList, list);
    env.storage()
        .persistent()
        .extend_ttl(&DataKey::AssetList, ASSET_TTL_BUMP, ASSET_TTL_BUMP);
}

pub fn append_asset_id(env: &Env, id: u64) {
    let mut list = load_asset_list(env);
    list.push_back(id);
    save_asset_list(env, &list);
}

// ── Next ID counter ───────────────────────────────────────────────────────────

pub fn next_id(env: &Env) -> u64 {
    let current: u64 = env
        .storage()
        .instance()
        .get::<DataKey, u64>(&DataKey::NextId)
        .unwrap_or(0);
    let next = current + 1;
    env.storage().instance().set(&DataKey::NextId, &next);
    // Keep instance storage alive as long as the contract exists.
    env.storage()
        .instance()
        .extend_ttl(ASSET_TTL_BUMP, ASSET_TTL_BUMP);
    next
}

// ── Rental storage ────────────────────────────────────────────────────────────

pub fn load_rental(env: &Env, asset_id: u64) -> Option<Rental> {
    let key = DataKey::ActiveRental(asset_id);
    let result = env.storage().persistent().get::<DataKey, Rental>(&key);
    if result.is_some() {
        env.storage()
            .persistent()
            .extend_ttl(&key, RENTAL_TTL_BUMP, RENTAL_TTL_BUMP);
    }
    result
}

pub fn save_rental(env: &Env, rental: &Rental) {
    let key = DataKey::ActiveRental(rental.asset_id);
    env.storage().persistent().set(&key, rental);
    env.storage()
        .persistent()
        .extend_ttl(&key, RENTAL_TTL_BUMP, RENTAL_TTL_BUMP);
}

pub fn remove_rental(env: &Env, asset_id: u64) {
    env.storage()
        .persistent()
        .remove(&DataKey::ActiveRental(asset_id));
}
