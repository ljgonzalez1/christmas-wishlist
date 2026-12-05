#!/bin/sh
# Database scenario test (real PostgreSQL ≥ 15): applies the schema to a scratch database as a NON-superuser and
# asserts its rules: immutable identities, one reservation per gift, split shares never over 100 %, block/unblock
# (held reservations, suspended shares), deletion cascades, admin protections, members-only data, rate limits,
# settings defaults, blocklists, alerts and the deployment seed. Twice: on the complete schema a new installation gets
# (server/assets/schema/current.sql) and on the migrations applied one by one (what an upgraded installation has). Usage:
#   PGHOST=127.0.0.1 PGPORT=5432 PGSUPERUSER=postgres PGSUPERPASSWORD=… sh tests/db/run.sh
set -eu
cd "$(dirname "$0")/../.."
SU="${PGSUPERUSER:-postgres}"
DB="lista_test_$$"
export PGPASSWORD="${PGSUPERPASSWORD:-}"
psql -X -q -U "$SU" -d postgres -c "CREATE ROLE ${DB} LOGIN PASSWORD 'scenario-test-password' NOSUPERUSER" -c "CREATE DATABASE ${DB} OWNER ${DB}"
psql -X -q -U "$SU" -d "$DB" -c "REVOKE ALL ON SCHEMA public FROM PUBLIC" -c "ALTER SCHEMA public OWNER TO ${DB}"
cleanup() { PGPASSWORD="${PGSUPERPASSWORD:-}" psql -X -q -U "$SU" -d postgres -c "DROP DATABASE IF EXISTS ${DB}" -c "DROP ROLE IF EXISTS ${DB}" >/dev/null 2>&1 || true; }
trap cleanup EXIT

export PGPASSWORD='scenario-test-password'
# The schema is recreated by its owner (the scratch role) before each mode
reset_schema() {
  psql -X -q -v ON_ERROR_STOP=1 -U "$DB" -d "$DB" -c "DROP SCHEMA public CASCADE" -c "CREATE SCHEMA public" >/dev/null
}
for mode in baseline migrations; do
  reset_schema
  if [ "$mode" = baseline ]; then
    echo "→ new installation: server/assets/schema/current.sql"
    psql -X -q -v ON_ERROR_STOP=1 -1 -U "$DB" -d "$DB" -f server/assets/schema/current.sql >/dev/null
  else
    for migration in server/assets/migrations/*.sql; do
      echo "→ $migration"
      psql -X -q -v ON_ERROR_STOP=1 -1 -U "$DB" -d "$DB" -f "$migration" >/dev/null
    done
  fi
  psql -X -v ON_ERROR_STOP=1 -U "$DB" -d "$DB" -f tests/db/scenario.sql
  echo "✅ database scenario passed ($mode)"
done
