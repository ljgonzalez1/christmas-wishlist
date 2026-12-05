#!/bin/sh
# Native (non-Docker) start: `yarn start`. Reads ENVIRONMENT from .env: "production" (any capitalisation, also the
# default) builds and starts the compiled server; any other value starts `nuxt dev` without building.
# The app generates its keys into KEYS_DIR on first start; the rest is chosen in the first-run setup (/setup).
set -eu
cd "$(dirname "$0")/.."
. ./docker/common/lista-lib.sh
[ -f .env ] || { echo "Create .env first: cp .env.example .env" >&2; exit 1; }

environment=$(sed -n 's/^ENVIRONMENT=//p' .env | tail -n 1)
if [ "$(lista_environment_mode "$environment")" = "production" ]; then
  yarn build
  exec node --env-file=.env .output/server/index.mjs
fi
exec yarn nuxt dev
