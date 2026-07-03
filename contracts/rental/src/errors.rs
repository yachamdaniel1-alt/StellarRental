use soroban_sdk::contracterror;

/// All errors that the StellarRental contract can return.
#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    /// The requested asset or rental record does not exist.
    NotFound = 1,
    /// The caller is not authorized to perform this action.
    Unauthorized = 2,
    /// The asset is not currently available for rent.
    NotAvailable = 3,
    /// The rental period supplied is invalid (e.g. 0 days).
    InvalidPeriod = 4,
    /// The daily rate or deposit amount is zero or negative.
    InvalidRate = 5,
    /// No active rental exists for the given asset.
    NotRented = 6,
    /// The rental is still active; this action cannot be taken yet.
    RentalActive = 7,
    /// The deposit has already been returned or claimed.
    AlreadyReturned = 8,
}
