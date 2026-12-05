#!/bin/sh
# Initialises PostgreSQL the first time, then runs it in the foreground.
#  - "postgres" superuser: only through the local socket (peer authentication, inside this container).
#  - the app role (POSTGRES_USER): NOT a superuser, owner of its database, SCRAM password from the network.
# No CPU/memory/pids assumptions: works the same in a VM, an LXC, a nested container or on bare metal.
#  - POSTGRES_PASSWORD left empty in .env: generated once into the shared keys volume (the app reads it there).
set -eu
. /usr/local/lib/lista/lista-lib.sh

: "${POSTGRES_USER:?POSTGRES_USER is missing}"
: "${POSTGRES_DB:?POSTGRES_DB is missing}"
# As root (first pass) the secret can be generated; the exported value survives the switch to the postgres user
lista_prepare_keys_dir
lista_ensure_secret POSTGRES_PASSWORD 24

case "$POSTGRES_USER" in *[!a-z0-9_]*|'') echo "Invalid POSTGRES_USER (only a-z, 0-9, _)" >&2; exit 1 ;; esac
case "$POSTGRES_DB" in *[!a-z0-9_]*|'') echo "Invalid POSTGRES_DB (only a-z, 0-9, _)" >&2; exit 1 ;; esac
[ "$POSTGRES_USER" = "postgres" ] && { echo "POSTGRES_USER cannot be 'postgres'" >&2; exit 1; }
[ "${#POSTGRES_PASSWORD}" -ge 16 ] || { echo "POSTGRES_PASSWORD must have at least 16 characters" >&2; exit 1; }

if [ "$(id -u)" = "0" ]; then
  mkdir -p "$PGDATA" /run/postgresql
  chown -R postgres:postgres "$PGDATA" /run/postgresql
  chmod 700 "$PGDATA"
  exec su-exec postgres "$0" "$@"
fi

local_start() { pg_ctl -D "$PGDATA" -w -o "-c listen_addresses=''" start >/dev/null; }
local_stop() { pg_ctl -D "$PGDATA" -m fast -w stop >/dev/null; }

if [ ! -s "$PGDATA/PG_VERSION" ]; then
  echo "[db] Initialising cluster…"
  initdb -D "$PGDATA" -U postgres -E UTF8 --locale=C --data-checksums \
    --auth-local=peer --auth-host=scram-sha-256 >/dev/null
  echo "include '/etc/postgresql/tuning.conf'" >> "$PGDATA/postgresql.conf"
  # Only SCRAM password connections from the Docker network; never 'trust'
  echo "host  $POSTGRES_DB  $POSTGRES_USER  0.0.0.0/0  scram-sha-256" >> "$PGDATA/pg_hba.conf"
  echo "host  $POSTGRES_DB  $POSTGRES_USER  ::/0       scram-sha-256" >> "$PGDATA/pg_hba.conf"

  local_start
  psql -v ON_ERROR_STOP=1 -q -U postgres -d postgres -v app_user="$POSTGRES_USER" -v app_pw="$POSTGRES_PASSWORD" -v app_db="$POSTGRES_DB" <<'SQL'
CREATE ROLE :"app_user" LOGIN PASSWORD :'app_pw' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION CONNECTION LIMIT 80;
CREATE DATABASE :"app_db" OWNER :"app_user" ENCODING 'UTF8' TEMPLATE template0;
REVOKE ALL ON DATABASE :"app_db" FROM PUBLIC;
SQL
  psql -v ON_ERROR_STOP=1 -q -U postgres -d "$POSTGRES_DB" -v app_user="$POSTGRES_USER" <<'SQL'
REVOKE ALL ON SCHEMA public FROM PUBLIC;
ALTER SCHEMA public OWNER TO :"app_user";
SQL
  local_stop
  echo "[db] Ready."
fi

set -- -D "$PGDATA"
add_mem() { # $1 = parameter, $2 = value (e.g. 512MB)
  [ -z "$2" ] && return 0
  case "$2" in *[!0-9kMGB]*|'') echo "[db] Invalid value for $1: $2" >&2; exit 1 ;; esac
  set_args="$set_args -c $1=$2"
}
add_int() {
  [ -z "$2" ] && return 0
  case "$2" in *[!0-9]*) echo "[db] Invalid value for $1: $2" >&2; exit 1 ;; esac
  set_args="$set_args -c $1=$2"
}
set_args=""
add_mem shared_buffers "${PG_SHARED_BUFFERS:-}"
add_mem effective_cache_size "${PG_EFFECTIVE_CACHE_SIZE:-}"
add_mem work_mem "${PG_WORK_MEM:-}"
add_mem maintenance_work_mem "${PG_MAINTENANCE_WORK_MEM:-}"
add_int max_worker_processes "${PG_MAX_WORKER_PROCESSES:-}"
add_int max_parallel_workers "${PG_MAX_PARALLEL_WORKERS:-}"
add_int max_parallel_workers_per_gather "${PG_MAX_PARALLEL_WORKERS_PER_GATHER:-}"
[ -n "$set_args" ] && echo "[db] Settings from the environment:$set_args"
# shellcheck disable=SC2086 # values were validated above (digits and units only)
exec postgres "$@" $set_args
