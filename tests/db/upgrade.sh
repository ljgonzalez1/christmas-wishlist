#!/bin/sh
# Upgrade test (real PostgreSQL ≥ 15): a 16.1 database with its data, upgraded with every newer migration, must
# describe exactly like a new installation — both the complete schema new installations get at once
# (server/assets/schema/current.sql) and the migrations applied one by one — (server/assets/sql/schema-description.sql;
# with pg_dump also every definition) and keep its data.
#   PGHOST=127.0.0.1 PGPORT=5432 PGSUPERUSER=postgres PGSUPERPASSWORD=… sh tests/db/upgrade.sh
set -eu
cd "$(dirname "$0")/../.."
SU="${PGSUPERUSER:-postgres}"
UPGRADED="lista_upgrade_$$"
FRESH="lista_fresh_$$"
BASELINE="lista_baseline_$$"
MIGRATIONS=server/assets/migrations
export PGPASSWORD="${PGSUPERPASSWORD:-}"
cleanup() {
  PGPASSWORD="${PGSUPERPASSWORD:-}" psql -X -q -U "$SU" -d postgres -c "DROP DATABASE IF EXISTS ${UPGRADED}" -c "DROP DATABASE IF EXISTS ${FRESH}" -c "DROP DATABASE IF EXISTS ${BASELINE}" >/dev/null 2>&1 || true
}
trap cleanup EXIT
apply() { psql -X -q -v ON_ERROR_STOP=1 -1 -U "$SU" -d "$1" -f "$2" >/dev/null; }
describe() { psql -X -A -t -v ON_ERROR_STOP=1 -U "$SU" -d "$1" -f server/assets/sql/schema-description.sql; }
# The oldest release this one upgrades in place (16.1.1 → 16.4.0: 016_02 … 016_05 on top); UPGRADE_FROM="..." tests
# another starting point
released="${UPGRADE_FROM:-001_init 016_01_store_files}"

psql -X -q -U "$SU" -d postgres -c "CREATE DATABASE ${UPGRADED}" -c "CREATE DATABASE ${FRESH}" -c "CREATE DATABASE ${BASELINE}"
for migration in $MIGRATIONS/*.sql; do apply "$FRESH" "$migration"; done
apply "$BASELINE" server/assets/schema/current.sql
# Without the comments and pg_dump's per-run token: what each object IS
definitions() { pg_dump --schema-only --no-owner --no-privileges -U "$SU" -d "$1" | grep -v -e '^--' -e '^\\restrict' -e '^\\unrestrict'; }
if [ "$(describe "$BASELINE")" != "$(describe "$FRESH")" ]; then
  echo "✖ the new-installation schema differs from the migrations:"
  describe "$FRESH" > /tmp/schema-fresh.txt; describe "$BASELINE" > /tmp/schema-baseline.txt
  diff /tmp/schema-fresh.txt /tmp/schema-baseline.txt | head -40
  exit 1
fi
if command -v pg_dump >/dev/null 2>&1; then
  if [ "$(definitions "$BASELINE")" != "$(definitions "$FRESH")" ]; then
    echo "✖ the new-installation schema defines something differently from the migrations:"
    definitions "$FRESH" > /tmp/definitions-fresh.sql; definitions "$BASELINE" > /tmp/definitions-baseline.sql
    diff /tmp/definitions-fresh.sql /tmp/definitions-baseline.sql | head -40
    exit 1
  fi
fi
echo "✅ a new installation (one step) has exactly the schema of the migrations"

if [ -z "$released" ]; then
  echo "✅ nothing released yet: the migrations install cleanly on an empty database"
  exit 0
fi

# The released migrations and data, then everything newer
for name in $released; do apply "$UPGRADED" "$MIGRATIONS/$name.sql"; done
apply "$UPGRADED" tests/db/upgrade-fixture.sql
for migration in $MIGRATIONS/*.sql; do
  case " $released " in *" $(basename "$migration" .sql) "*) continue ;; esac
  echo "→ upgrade: $migration"
  apply "$UPGRADED" "$migration"
done

if [ "$(describe "$UPGRADED")" != "$(describe "$FRESH")" ]; then
  echo "✖ upgraded schema differs from a fresh install:"
  describe "$UPGRADED" > /tmp/schema-upgraded.txt; describe "$FRESH" > /tmp/schema-fresh.txt
  diff /tmp/schema-fresh.txt /tmp/schema-upgraded.txt | head -40
  exit 1
fi
psql -X -q -v ON_ERROR_STOP=1 -U "$SU" -d "$UPGRADED" <<'SQL'
DO $$
BEGIN
  IF (SELECT count(*) FROM users) <> 4 THEN RAISE EXCEPTION 'accounts were lost'; END IF;
  IF (SELECT p.given_names FROM user_profiles p JOIN users u ON u.id = p.user_id WHERE u.username = 'ana') <> 'Ana' THEN RAISE EXCEPTION 'profiles were lost'; END IF;
  IF (SELECT value FROM settings WHERE key = 'gift_field_modes') <> '{"item": {"link": "optional"}}' THEN RAISE EXCEPTION 'settings were lost'; END IF;
  -- 16.1 → 17: every tracked file kept, each in its bucket; the network settings of 16 stay (the app converts them)
  IF (SELECT count(*) FROM store_files) <> 2 THEN RAISE EXCEPTION 'tracked files were lost'; END IF;
  IF (SELECT bucket FROM store_files WHERE purpose = 'log') <> 'app' THEN RAISE EXCEPTION 'log copies are not in the app bucket'; END IF;
  IF (SELECT bucket FROM store_files WHERE purpose = 'art') <> 'gifts' THEN RAISE EXCEPTION 'drawings are not in the gifts bucket'; END IF;
  IF (SELECT value ->> 'apiPath' FROM settings WHERE key = 'network') <> '/api-mia/1234' THEN RAISE EXCEPTION 'network settings were lost'; END IF;
  -- → 16.3: every gift keeps its photo, link and price, without a price with discount nor more photos
  IF (SELECT photo_id || ' ' || url || ' ' || price FROM gifts WHERE name = 'Mochila') <> 'photo-fixture-0000001 https://tienda.example/mochila 50000' THEN RAISE EXCEPTION 'gifts were changed'; END IF;
  IF (SELECT sale_price FROM gifts WHERE name = 'Mochila') IS NOT NULL OR EXISTS (SELECT 1 FROM gift_photos) THEN RAISE EXCEPTION 'gifts got data they never had'; END IF;
  -- → 16.3.2: no other place to find it until the owner adds one
  IF (SELECT alt_url IS NOT NULL OR alt_store IS NOT NULL FROM gifts WHERE name = 'Mochila') THEN RAISE EXCEPTION 'gifts got another shop they never had'; END IF;
  IF NOT (SELECT in_use FROM images WHERE id = 'photo-fixture-0000001') THEN RAISE EXCEPTION 'a photo in use was released'; END IF;
  -- → 16.4: gifts keep the stars and second-hand they were saved with (only new gifts start with one star); every
  --    photo without its copies (the profile photo's 16 and 64 px ones too) waits for the background job; ids stay
  IF (SELECT priority || ' ' || secondhand_ok FROM gifts WHERE id = '16100000-0000-4000-8000-000000000002') <> '2 true' THEN RAISE EXCEPTION 'a gift lost its stars or second-hand'; END IF;
  IF (SELECT avatar_image_id FROM user_profiles p JOIN users u ON u.id = p.user_id WHERE u.username = 'ana') <> 'avatar-fixture-00001' THEN RAISE EXCEPTION 'a profile lost its photo'; END IF;
  IF EXISTS (SELECT 1 FROM images WHERE variants_done_at IS NOT NULL OR variants_attempts <> 0) THEN RAISE EXCEPTION 'photos are not waiting for their copies'; END IF;
  IF (SELECT count(*) FROM images) <> 2 OR (SELECT count(*) FROM gifts) <> 2 THEN RAISE EXCEPTION 'rows were lost or added'; END IF;
  -- → 16.6: one initial budget per person (the budget wins over the opening balance; the old values are cleared)
  IF (SELECT initial_budget FROM account_details WHERE username = 'ana') <> 150000 THEN RAISE EXCEPTION 'the budget did not become the initial budget'; END IF;
  IF (SELECT initial_budget FROM account_details WHERE username = 'beto') <> -5000 THEN RAISE EXCEPTION 'the opening balance did not become the initial budget'; END IF;
  IF (SELECT initial_budget FROM account_details WHERE username = 'admin') IS NOT NULL THEN RAISE EXCEPTION 'an initial budget appeared from nothing'; END IF;
  IF EXISTS (SELECT 1 FROM user_settings WHERE gift_budget IS NOT NULL OR starting_balance <> 0) THEN RAISE EXCEPTION 'the old values were not cleared'; END IF;
END $$;
SQL
echo "✅ released migrations + newer ones match a new installation and keep the data"
