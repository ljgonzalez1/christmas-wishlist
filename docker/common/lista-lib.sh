#!/bin/sh
# Shared shell helpers (POSIX sh / BusyBox), sourced by the container entrypoints, the image build and
# scripts/start.sh. Never prints a secret.

# "production" (any capitalisation, surrounding spaces or quotes ignored; also the default when empty) or
# "development" for any other value.
lista_environment_mode() {
  value=$(printf '%s' "${1:-production}" | tr -d " \"'\r" | tr 'A-Z' 'a-z')
  if [ -z "$value" ] || [ "$value" = "production" ]; then echo production; else echo development; fi
}

lista_random_hex() { # $1 = bytes of randomness → twice as many hex characters
  od -An -N"$1" -tx1 /dev/urandom | tr -d ' \n'
}

# Takes the lock that keeps two containers from generating the same secret at once (gives up after ~30 s).
lista_lock_keys() {
  attempts=0
  until mkdir "$LISTA_KEYS_DIR/.lock" 2>/dev/null; do
    attempts=$((attempts + 1))
    [ "$attempts" -ge 30 ] && { rmdir "$LISTA_KEYS_DIR/.lock" 2>/dev/null || true; continue; }
    sleep 1
  done
}

lista_unlock_keys() {
  rmdir "$LISTA_KEYS_DIR/.lock" 2>/dev/null || true
}

# As root: the keys directory belongs to the app user (uid 10001, mode 700) whichever container created the volume.
lista_prepare_keys_dir() {
  : "${LISTA_KEYS_DIR:?LISTA_KEYS_DIR is not set}"
  [ "$(id -u)" = "0" ] || return 0
  mkdir -p "$LISTA_KEYS_DIR"
  chown "${LISTA_KEYS_OWNER:-10001:10001}" "$LISTA_KEYS_DIR"
  chmod 700 "$LISTA_KEYS_DIR"
}

# lista_ensure_secret NAME BYTES [PREFIX]
# A value set in the environment (.env) always wins. Otherwise the value kept in $LISTA_KEYS_DIR is used, or a
# random one is generated there once (PREFIX + hex). The result is exported. Files belong to the app user (uid
# 10001), mode 0400, so the app can read them and the setup can replace them.
lista_ensure_secret() {
  name="$1"
  prefix="${3:-}"
  eval "current=\${$name:-}"
  [ -n "$current" ] && return 0
  : "${LISTA_KEYS_DIR:?LISTA_KEYS_DIR is not set}"
  file="$LISTA_KEYS_DIR/$name"
  if [ ! -s "$file" ]; then
    if [ ! -w "$LISTA_KEYS_DIR" ]; then
      echo "[keys] $name is empty in .env and $LISTA_KEYS_DIR is read-only here; waiting for the app to create it" >&2
      return 1
    fi
    lista_lock_keys
    if [ ! -s "$file" ]; then
      temporary="$file.$$.tmp"
      (umask 077 && printf '%s%s\n' "$prefix" "$(lista_random_hex "$2")" > "$temporary")
      [ "$(id -u)" = "0" ] && chown "${LISTA_KEYS_OWNER:-10001:10001}" "$temporary"
      chmod 0400 "$temporary"
      mv -f "$temporary" "$file"
      echo "[keys] $name was empty in .env: generated once and kept in the keys volume"
    fi
    lista_unlock_keys
  fi
  value=$(tr -d '\r\n' < "$file")
  export "$name=$value"
}
