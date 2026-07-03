#![cfg(test)]

extern crate std;

use soroban_sdk::{
    testutils::{Address as _, Ledger, LedgerInfo},
    token::{StellarAssetClient, TokenClient},
    Address, BytesN, Env,
};

use crate::{errors::Error, RentalContract, RentalContractClient};

// ── Helpers ───────────────────────────────────────────────────────────────────

/// Create a test Soroban environment with a predictable ledger state.
fn create_env() -> Env {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set(LedgerInfo {
        timestamp: 1_700_000_000,
        protocol_version: 21,
        sequence_number: 1,
        network_id: Default::default(),
        base_reserve: 10,
        min_temp_entry_ttl: 1,
        min_persistent_entry_ttl: 1,
        max_entry_ttl: 6_312_000,
    });
    env
}

/// Deploy the rental contract and return its client.
fn deploy_contract(env: &Env) -> (Address, RentalContractClient<'_>) {
    let contract_id = env.register_contract(None, RentalContract);
    (
        contract_id.clone(),
        RentalContractClient::new(env, &contract_id),
    )
}

/// Create a native SAC token, mint `amount` to `recipient`, and return the token address.
fn create_token(env: &Env, admin: &Address, recipient: &Address, amount: i128) -> Address {
    let token_id = env.register_stellar_asset_contract_v2(admin.clone());
    let token_address = token_id.address();
    let sac = StellarAssetClient::new(env, &token_address);
    sac.mint(recipient, &amount);
    token_address
}

fn sample_name_hash(env: &Env) -> BytesN<32> {
    BytesN::from_array(env, &[0u8; 32])
}

// ── Unit Tests ────────────────────────────────────────────────────────────────

#[test]
fn list_asset_stores_correctly() {
    let env = create_env();
    let (_, client) = deploy_contract(&env);

    let owner = Address::generate(&env);
    let token_admin = Address::generate(&env);
    let token = create_token(&env, &token_admin, &owner, 0);

    let id = client.list_asset(&owner, &sample_name_hash(&env), &token, &100, &500);

    assert_eq!(id, 1);

    let asset = client.get_asset(&id);
    assert_eq!(asset.id, 1);
    assert_eq!(asset.owner, owner);
    assert_eq!(asset.daily_rate, 100);
    assert_eq!(asset.deposit_amount, 500);
    assert!(asset.available);
    assert_eq!(asset.total_rentals, 0);
}

#[test]
fn rent_asset_transfers_fee_to_owner_immediately() {
    let env = create_env();
    let (_, client) = deploy_contract(&env);

    let owner = Address::generate(&env);
    let renter = Address::generate(&env);
    let token_admin = Address::generate(&env);

    // Renter needs: 3 days * 100 + 500 deposit = 800
    let token = create_token(&env, &token_admin, &renter, 800);

    let id = client.list_asset(&owner, &sample_name_hash(&env), &token, &100, &500);

    client.rent_asset(&renter, &id, &3);

    let token_client = TokenClient::new(&env, &token);
    // Owner should have received the rental fee immediately: 3 * 100 = 300
    assert_eq!(token_client.balance(&owner), 300);
}

#[test]
fn rent_asset_holds_deposit_in_contract() {
    let env = create_env();
    let (contract_id, client) = deploy_contract(&env);

    let owner = Address::generate(&env);
    let renter = Address::generate(&env);
    let token_admin = Address::generate(&env);

    // 2 days * 200 rate + 1000 deposit = 1400
    let token = create_token(&env, &token_admin, &renter, 1400);
    let token_addr = token.clone();

    let id = client.list_asset(&owner, &sample_name_hash(&env), &token_addr, &200, &1000);

    client.rent_asset(&renter, &id, &2);

    let token_client = TokenClient::new(&env, &token_addr);
    // Contract should hold exactly the deposit: 1000
    assert_eq!(token_client.balance(&contract_id), 1000);
    // Renter has 0 remaining
    assert_eq!(token_client.balance(&renter), 0);
}

#[test]
fn rent_unavailable_asset_fails() {
    let env = create_env();
    let (_, client) = deploy_contract(&env);

    let owner = Address::generate(&env);
    let renter1 = Address::generate(&env);
    let renter2 = Address::generate(&env);
    let token_admin = Address::generate(&env);

    let token = create_token(&env, &token_admin, &renter1, 600);
    // Give renter2 enough balance too
    StellarAssetClient::new(&env, &token).mint(&renter2, &600);

    let id = client.list_asset(&owner, &sample_name_hash(&env), &token, &100, &500);

    client.rent_asset(&renter1, &id, &1);

    let err = client
        .try_rent_asset(&renter2, &id, &1)
        .unwrap_err()
        .unwrap();
    assert_eq!(err, Error::NotAvailable);
}

#[test]
fn return_asset_releases_deposit_to_renter() {
    let env = create_env();
    let (_, client) = deploy_contract(&env);

    let owner = Address::generate(&env);
    let renter = Address::generate(&env);
    let token_admin = Address::generate(&env);

    let token = create_token(&env, &token_admin, &renter, 700);

    let id = client.list_asset(&owner, &sample_name_hash(&env), &token, &100, &400);

    // 3 days * 100 + 400 = 700
    client.rent_asset(&renter, &id, &3);

    let token_client = TokenClient::new(&env, &token);
    assert_eq!(token_client.balance(&renter), 0);

    client.return_asset(&renter, &id);

    // Renter should receive their deposit back: 400
    assert_eq!(token_client.balance(&renter), 400);

    let asset = client.get_asset(&id);
    assert!(asset.available);
    assert_eq!(asset.total_rentals, 1);
}

#[test]
fn claim_deposit_by_owner_after_deadline() {
    let env = create_env();
    let (_, client) = deploy_contract(&env);

    let owner = Address::generate(&env);
    let renter = Address::generate(&env);
    let token_admin = Address::generate(&env);

    let token = create_token(&env, &token_admin, &renter, 700);

    let id = client.list_asset(&owner, &sample_name_hash(&env), &token, &100, &400);

    client.rent_asset(&renter, &id, &3);

    // Fast-forward past rental end (3 days = 259,200 s) + 24h buffer (86,400 s)
    env.ledger().set(LedgerInfo {
        timestamp: 1_700_000_000 + 3 * 86_400 + 86_400 + 1,
        protocol_version: 21,
        sequence_number: 2,
        network_id: Default::default(),
        base_reserve: 10,
        min_temp_entry_ttl: 1,
        min_persistent_entry_ttl: 1,
        max_entry_ttl: 6_312_000,
    });

    let token_client = TokenClient::new(&env, &token);
    let owner_before = token_client.balance(&owner);

    client.claim_deposit(&owner, &id);

    // Owner gains the deposit on top of the earlier rental fee
    assert_eq!(token_client.balance(&owner), owner_before + 400);
    let asset = client.get_asset(&id);
    assert!(asset.available);
}

#[test]
fn claim_deposit_before_deadline_fails() {
    let env = create_env();
    let (_, client) = deploy_contract(&env);

    let owner = Address::generate(&env);
    let renter = Address::generate(&env);
    let token_admin = Address::generate(&env);

    let token = create_token(&env, &token_admin, &renter, 700);

    let id = client.list_asset(&owner, &sample_name_hash(&env), &token, &100, &400);

    client.rent_asset(&renter, &id, &3);

    // Still within the rental period — should fail
    let err = client.try_claim_deposit(&owner, &id).unwrap_err().unwrap();
    assert_eq!(err, Error::RentalActive);
}

#[test]
fn delist_active_rental_fails() {
    let env = create_env();
    let (_, client) = deploy_contract(&env);

    let owner = Address::generate(&env);
    let renter = Address::generate(&env);
    let token_admin = Address::generate(&env);

    let token = create_token(&env, &token_admin, &renter, 700);

    let id = client.list_asset(&owner, &sample_name_hash(&env), &token, &100, &400);

    client.rent_asset(&renter, &id, &3);

    let err = client.try_delist_asset(&owner, &id).unwrap_err().unwrap();
    assert_eq!(err, Error::RentalActive);
}

#[test]
fn delist_available_asset_succeeds() {
    let env = create_env();
    let (_, client) = deploy_contract(&env);

    let owner = Address::generate(&env);
    let token_admin = Address::generate(&env);
    let token = create_token(&env, &token_admin, &owner, 0);

    let id = client.list_asset(&owner, &sample_name_hash(&env), &token, &100, &400);

    client.delist_asset(&owner, &id);

    let asset = client.get_asset(&id);
    assert!(!asset.available);
}

// ── Integration Tests ─────────────────────────────────────────────────────────

/// Full happy path: list → rent for 3 days → return → verify balances.
#[test]
fn integration_rent_and_return() {
    let env = create_env();
    let (_, client) = deploy_contract(&env);

    let owner = Address::generate(&env);
    let renter = Address::generate(&env);
    let token_admin = Address::generate(&env);

    // 3 * 200 + 1000 deposit = 1600
    let token = create_token(&env, &token_admin, &renter, 1_600);

    let id = client.list_asset(&owner, &sample_name_hash(&env), &token, &200, &1000);

    client.rent_asset(&renter, &id, &3);

    let token_client = TokenClient::new(&env, &token);

    // Owner received rental fee immediately
    assert_eq!(token_client.balance(&owner), 600);
    // Renter balance is 0 (fee + deposit deducted)
    assert_eq!(token_client.balance(&renter), 0);

    // Fast forward past 3 days (not required for return, just to show flexibility)
    env.ledger().set(LedgerInfo {
        timestamp: 1_700_000_000 + 3 * 86_400 + 1,
        protocol_version: 21,
        sequence_number: 2,
        network_id: Default::default(),
        base_reserve: 10,
        min_temp_entry_ttl: 1,
        min_persistent_entry_ttl: 1,
        max_entry_ttl: 6_312_000,
    });

    client.return_asset(&renter, &id);

    // Renter gets deposit back
    assert_eq!(token_client.balance(&renter), 1000);
    // Owner keeps the rental fee
    assert_eq!(token_client.balance(&owner), 600);

    let asset = client.get_asset(&id);
    assert!(asset.available);
    assert_eq!(asset.total_rentals, 1);
}

/// Non-return path: list → rent → fast-forward past end + buffer → owner claims deposit.
#[test]
fn integration_owner_claims_deposit_for_non_return() {
    let env = create_env();
    let (_contract_id, client) = deploy_contract(&env);

    let owner = Address::generate(&env);
    let renter = Address::generate(&env);
    let token_admin = Address::generate(&env);

    // 2 * 150 + 800 deposit = 1100
    let token = create_token(&env, &token_admin, &renter, 1_100);

    let id = client.list_asset(&owner, &sample_name_hash(&env), &token, &150, &800);

    client.rent_asset(&renter, &id, &2);

    let token_client = TokenClient::new(&env, &token);
    // Owner received rental fee: 300
    assert_eq!(token_client.balance(&owner), 300);

    // Fast-forward: 2 days + 24h buffer + 1 second
    env.ledger().set(LedgerInfo {
        timestamp: 1_700_000_000 + 2 * 86_400 + 86_400 + 1,
        protocol_version: 21,
        sequence_number: 3,
        network_id: Default::default(),
        base_reserve: 10,
        min_temp_entry_ttl: 1,
        min_persistent_entry_ttl: 1,
        max_entry_ttl: 6_312_000,
    });

    client.claim_deposit(&owner, &id);

    // Owner now has rental fee + deposit: 300 + 800 = 1100
    assert_eq!(token_client.balance(&owner), 1_100);

    let asset = client.get_asset(&id);
    assert!(asset.available);
    assert_eq!(asset.total_rentals, 1);
}
