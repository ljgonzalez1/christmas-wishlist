#!/bin/sh
# Air-gapped: loads the exported images and starts the stack WITHOUT Internet access.
# Usage (on the intranet): sh scripts/import-images.sh lista-navidena-images.tar.gz
set -eu
cd "$(dirname "$0")/.."
IN="${1:-lista-navidena-images.tar.gz}"
[ -f "$IN" ] || { echo "$IN does not exist" >&2; exit 1; }
gunzip -c "$IN" | docker load
[ -f .env ] || { echo "Create .env first: cp .env.example .env (then open the site and follow /setup)" >&2; exit 1; }
docker compose up -d --no-build --pull never
echo "✅ Stack started without Internet. Automatic exchange-rate lookups will not work: use the manual rate."
