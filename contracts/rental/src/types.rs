use soroban_sdk::{contracttype, Address, BytesN};

/// On-chain representation of a listed asset.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Asset {
    /// Auto-incrementing asset identifier.
    pub id: u64,
    /// Account that listed the asset.
    pub owner: Address,
    /// SHA-256 hash of the asset name (keeps on-chain storage cheap).
    pub name_hash: BytesN<32>,
    /// Token contract address used for payment (e.g. USDC or native XLM wrapper).
    pub token: Address,
    /// Cost per day in the smallest token unit (e.g. stroops or USDC micro-units).
    pub daily_rate: i128,
    /// Security deposit locked in escrow for the duration of the rental.
    pub deposit_amount: i128,
    /// Whether the asset is currently available for new rentals.
    pub available: bool,
    /// Address of the current renter (None when not rented).
    pub current_renter: Option<Address>,
    /// Ledger timestamp at which the rental period ends (None when not rented).
    pub rental_end: Option<u64>,
    /// Lifetime count of completed rentals for this asset.
    pub total_rentals: u32,
}

/// On-chain record for a single rental agreement.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Rental {
    pub asset_id: u64,
    pub renter: Address,
    /// Ledger timestamp at which the rental started.
    pub start: u64,
    /// Ledger timestamp at which the rental is scheduled to end.
    pub end: u64,
    /// Snapshot of the daily rate at the time of booking.
    pub daily_rate: i128,
    /// Snapshot of the deposit at the time of booking.
    pub deposit_amount: i128,
    /// Total rental fee paid upfront to the owner.
    pub total_rental_fee: i128,
    /// True once the deposit has been returned or claimed.
    pub deposit_returned: bool,
}

/// Storage keys used throughout the contract.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum DataKey {
    /// Stores an [`Asset`] keyed by its numeric id.
    Asset(u64),
    /// Stores the ordered `Vec<u64>` of all asset ids.
    AssetList,
    /// Stores the [`Rental`] record for an active rental.
    ActiveRental(u64),
    /// Counter that supplies the next asset id.
    NextId,
}
