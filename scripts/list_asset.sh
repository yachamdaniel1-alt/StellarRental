#!/usr/bin/env bash
# =============================================================================
# list_asset.sh — List a new asset on the StellarRental contract
#
# Usage:
#   ./scripts/list_asset.sh <OWNER_KEY_ALIAS> <ASSET_NAME> <DAILY_RATE> \
#                            <DEPOSIT_AMOUNT> <TOKEN_ADDRESS>
#
# Example:
#   ./scripts/list_asset.sh alice "Canon EOS R5" 500000 2000000 \
#       CBIELTK6YBZJU5UP2WWQEQPMVOJFHV3CFZG55KCBMJH/USDC
# =============================================================================
set -euo pipefail

OWNER_KEY="${1:?Usage: $0 OWNER_KEY_ALIAS ASSET_NAME DAILY_RATE DEPOSIT_AMOUNT TOKEN_ADDRESS}"
ASSET_NAME="${2:?Missing ASSET_NAME}"
DAILY_RATE="${3:?Missing DAILY_RATE}"
DEPOSIT_AMOUNT="${4:?Missing DEPOSIT_AMOUNT}"
TOKEN_ADDRESS="${5:?Missing TOKEN_ADDRESS}"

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

# Hash the asset name client-side using sha256sum (Linux) or shasum -a 256 (macOS)
if command -v sha256sum &>/dev/null; then
  NAME_HASH=$(printf '%s' "$ASSET_NAME" | sha256sum | awk '{print $1}')
elif command -v shasum &>/dev/null; then
  NAME_HASH=$(printf '%s' "$ASSET_NAME" | shasum -a 256 | awk '{print $1}')
else
  echo "❌  sha256sum / shasum not found. Cannot hash asset name."
  exit 1
fi

echo "📦  Listing asset on StellarRental ($NETWORK)…"
echo "    Name  : $ASSET_NAME"
echo "    Hash  : $NAME_HASH"
echo "    Rate  : $DAILY_RATE / day"
echo "    Deposit: $DEPOSIT_AMOUNT"
echo "    Token : $TOKEN_ADDRESS"
echo ""

ASSET_ID=$(stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source "$OWNER_KEY" \
  --network "$NETWORK" \
  -- list_asset \
  --owner "$(stellar keys address "$OWNER_KEY")" \
  --name_hash "$NAME_HASH" \
  --token "$TOKEN_ADDRESS" \
  --daily_rate "$DAILY_RATE" \
  --deposit_amount "$DEPOSIT_AMOUNT")

echo "✅  Asset listed with ID: $ASSET_ID"
