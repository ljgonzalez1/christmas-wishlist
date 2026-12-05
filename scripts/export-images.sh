#!/bin/sh
# Air-gapped: builds and exports every image of the stack into a single .tar.gz file.
# Usage (on a machine WITH Internet): sh scripts/export-images.sh [file.tar.gz]
set -eu
cd "$(dirname "$0")/.."
OUT="${1:-lista-navidena-images.tar.gz}"
docker compose build
docker save lista-navidena-app:latest lista-navidena-db:17-alpine | gzip -6 > "$OUT"
echo "✅ Images exported to $OUT ($(du -h "$OUT" | cut -f1))."
echo "   Copy the project (without node_modules) + this file to the intranet and run: sh scripts/import-images.sh $OUT"
