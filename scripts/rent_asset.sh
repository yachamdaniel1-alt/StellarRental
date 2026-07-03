#!/usr/bin/env bash
# =============================================================================
# rent_asset.sh — Rent an asset on the StellarRental contract
#
# Usage:
#   ./scripts/rent_asset.sh <RENTER_KEY_ALIAS> <ASSET_ID> <RENTAL_DAYS>
#
# Example:
#   ./scripts/rent_asset.sh bob 1 3
# =============================================================================
set -euo pipefail

RENTER_KEY="${1:?Usage: $0 RENTER_KEY_ALIAS ASSET_ID RENTAL_DAYS}"
ASSET_ID="${2:?Missing ASSET_ID}"
RENTAL_DAYS="${3:?Missing RENTAL_DAYS}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
ENV_FILE="$ROOT_DIR/frontend/.env.local"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "❌  $ENV_FILE not found. Run scripts/deploy_testnet.sh first."
  exit 1
fi

# shellcheck disable=SC1090
source "$ENV_FILE"
CONTRACT_ID="${NEXT_PUBLIC_CONTRACT_ID:?CONTRACT_ID not set in .env.local}"
NETWORK="${NEXT_PUBLIC_NETWORK:-testnet}"

RENTER_ADDRESS=$(stellar keys address "$RENTER_KEY")

echo "🔑  Renting asset on StellarRental ($NETWORK)…"
echo "    Asset ID    : $ASSET_ID"
echo "    Renter      : $RENTER_ADDRESS"
echo "    Rental Days : $RENTAL_DAYS"
echo ""

# Fetch asset info first to show cost preview
echo "📊  Fetching asset info for cost preview…"
ASSET_INFO=$(stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source "$RENTER_KEY" \
  --network "$NETWORK" \
  -- get_asset \
  --id "$ASSET_ID" 2>/dev/null || echo "{}")

echo "    Asset info: $ASSET_INFO"
echo ""

stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source "$RENTER_KEY" \
  --network "$NETWORK" \
  -- rent_asset \
  --renter "$RENTER_ADDRESS" \
  --asset_id "$ASSET_ID" \
  --rental_days "$RENTAL_DAYS"

echo "✅  Asset $ASSET_ID rented for $RENTAL_DAYS day(s)."
echo "    Use scripts/return_asset.sh to return and reclaim your deposit."
