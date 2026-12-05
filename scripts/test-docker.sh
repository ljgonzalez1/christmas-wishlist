#!/bin/sh
# Integration tests against a TEMPORARY stack: its own Compose project, port and volumes, removed at the end (also
# on failure or Ctrl+C). Nothing of a running installation is touched. Needs Docker with Compose v2 and Node 22.
#   yarn test:docker                 # build, install through the setup API, integration tests, smoke tests, remove
#   WITH_E2E=1 yarn test:docker      # also the Selenium journeys (CHROMEDRIVER / CHROME_BIN as for yarn test:e2e)
#   KEEP=1 yarn test:docker          # leave the stack running to look at it (remove: docker compose -p <name> down -v)
set -eu
cd "$(dirname "$0")/.."

PROJECT="lista-test-$(date +%s)"
HTTP_PORT="${TEST_HTTP_PORT:-18080}"
DB_PORT="${TEST_DB_PORT:-55433}"
ENV_FILE="$(mktemp)"
COMPOSE="docker compose -p $PROJECT --env-file $ENV_FILE -f docker-compose.yml -f docker-compose.test.yml"

cleanup() {
  status=$?
  if [ "${KEEP:-0}" = "1" ]; then
    echo "Stack kept: $PROJECT (http://127.0.0.1:$HTTP_PORT). Remove it with: docker compose -p $PROJECT down -v"
  else
    $COMPOSE down -v --remove-orphans >/dev/null 2>&1 || true
  fi
  rm -f "$ENV_FILE"
  exit "$status"
}
trap cleanup EXIT INT TERM

random_hex() { od -An -N"$1" -tx1 /dev/urandom | tr -d ' \n'; }
DB_PASSWORD="$(random_hex 24)"
cat > "$ENV_FILE" <<ENV
APP_ENV_FILE=$ENV_FILE
ENVIRONMENT=production
HTTP_BIND=127.0.0.1
HTTP_PORT=$HTTP_PORT
TEST_DB_PORT=$DB_PORT
POSTGRES_PASSWORD=$DB_PASSWORD
API_ENTRIES=/api/v1
ENV

echo "→ building and starting $PROJECT on 127.0.0.1:$HTTP_PORT"
$COMPOSE up -d --build --wait
SETUP_CODE="$($COMPOSE exec -T app cat /var/lib/lista-keys/SETUP_CODE | tr -d '\r\n')"

export TEST_BASE_URL="http://127.0.0.1:$HTTP_PORT"
export TEST_SETUP_CODE="$SETUP_CODE"
export TEST_ADMIN_PASSWORD="test-$(random_hex 12)"
export TEST_DATABASE_URL="postgres://lista:$DB_PASSWORD@127.0.0.1:$DB_PORT/lista"
export E2E_BASE_URL="http://localhost:$HTTP_PORT"
# The test stack's API answers at /api/v1 on the site (.env above and tests/support/site-setup.ts)
export TEST_API_BASE=/api/v1

echo "→ smoke tests (fresh stack, setup pending)"
node scripts/smoke-test.mjs
echo "→ integration tests (they install the site through the setup API first)"
yarn vitest run --project integration
echo "→ smoke tests (installed)"
SMOKE_INSTALLED=1 node scripts/smoke-test.mjs
if [ "${WITH_E2E:-0}" = "1" ]; then
  echo "→ browser journeys"
  yarn vitest run --project e2e
fi
echo "✅ temporary stack passed"
