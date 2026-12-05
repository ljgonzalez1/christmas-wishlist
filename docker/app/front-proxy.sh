#!/bin/sh
# Lista Navideña 16.12.0 — the app's front proxy (docker/app/nginx.conf), sourced by the entrypoint for ROLE=app in
# production. nginx answers port 3000 (as always) and the app listens on 127.0.0.1:3001 behind it: the files of the
# public buckets and the backups' downloads go straight from the storage to the browser, everything else reaches the
# app unchanged. Whenever the proxy cannot be trusted (no nginx in the image, FRONT_PROXY=off in .env, its
# configuration fails `nginx -t`, it does not answer once the app is up, it keeps stopping) the app answers port 3000
# itself, exactly as until 16.11.2: the site never depends on the proxy.

LISTA_FRONT_RUN_DIR=/tmp/lista-nginx
LISTA_FRONT_CONF_DIR=/etc/lista
LISTA_FRONT_APP_PORT=3001
LISTA_FRONT_PUBLIC_PORT=3000
LISTA_FRONT_MAX_RESTARTS=5
LISTA_FRONT_STORAGE=

lista_front_say() {
  printf '[front-proxy] %s\n' "$*"
}

# The bundled storage's host name when the storage is it (S3 at "http://<host>:3900", path-style), else nothing.
lista_front_storage_host() {
  [ "${STORAGE_DRIVER:-s3}" = "local" ] && return 0
  case $(printf '%s' "${STORAGE_FORCE_PATH_STYLE:-true}" | tr 'A-Z' 'a-z') in false|0|no) return 0 ;; esac
  endpoint=${STORAGE_ENDPOINT:-http://storage:3900}
  endpoint=${endpoint%/}
  case "$endpoint" in http://*:3900) ;; *) return 0 ;; esac
  host=${endpoint#http://}
  host=${host%:3900}
  case "$host" in ''|*[!A-Za-z0-9.-]*) return 0 ;; esac
  printf '%s' "$host"
}

# Docker's own name server (the storage's name may change address when its container is recreated).
lista_front_resolver() {
  servers=$(awk '$1 == "nameserver" && $2 ~ /^[0-9.]+$/ { printf "%s ", $2 }' /etc/resolv.conf 2>/dev/null)
  printf '%s' "${servers:-127.0.0.11}"
}

lista_front_wanted() {
  case $(printf '%s' "${FRONT_PROXY:-auto}" | tr 'A-Z' 'a-z') in
    off|false|0|no|none) lista_front_say "off (FRONT_PROXY=${FRONT_PROXY:-}): the app answers port $LISTA_FRONT_PUBLIC_PORT itself"; return 1 ;;
  esac
  command -v nginx >/dev/null 2>&1 && return 0
  lista_front_say "nginx is not in this image: the app answers port $LISTA_FRONT_PUBLIC_PORT itself"
  return 1
}

lista_front_write_config() {
  storage_host=$(lista_front_storage_host)
  resolver=$(lista_front_resolver)
  for dir in client-body proxy fastcgi uwsgi scgi; do
    mkdir -p "$LISTA_FRONT_RUN_DIR/$dir" || return 1
  done
  sed -e "s|@RUN_DIR@|$LISTA_FRONT_RUN_DIR|g" -e "s|@CONF_DIR@|$LISTA_FRONT_CONF_DIR|g" -e "s|@APP_PORT@|$LISTA_FRONT_APP_PORT|g" \
    -e "s|@RESOLVER@|$resolver|g" -e "s|@STORAGE_HOST@|$storage_host|g" \
    "$LISTA_FRONT_CONF_DIR/nginx.conf" > "$LISTA_FRONT_RUN_DIR/nginx.conf" || return 1
  if [ -z "$storage_host" ]; then
    # Another storage: nothing goes straight to it, every file keeps going through the app
    sed -i '/#@storage-begin/,/#@storage-end/d' "$LISTA_FRONT_RUN_DIR/nginx.conf" || return 1
    lista_front_say "the storage is not the bundled one: files keep going through the app"
  fi
  LISTA_FRONT_STORAGE=${storage_host:+$storage_host:3900}
}

lista_front_nginx() {
  nginx -p "$LISTA_FRONT_RUN_DIR/" -e stderr -c "$LISTA_FRONT_RUN_DIR/nginx.conf" "$@"
}

lista_front_is_alive() {
  [ -n "$1" ] && kill -0 "$1" 2>/dev/null
}

# 0 when the address answers 2xx (three tries, a second apart)
lista_front_answers() {
  for attempt in 1 2 3; do
    wget -q -T 5 -O /dev/null "$1" 2>/dev/null && return 0
    sleep 1
  done
  return 1
}

# Waits for a process to end, at most $2 seconds (then it is stopped for good); returns its status.
lista_front_wait_for() {
  wait_left=$2
  while [ "$wait_left" -gt 0 ] && lista_front_is_alive "$1"; do
    sleep 1
    wait_left=$((wait_left - 1))
  done
  lista_front_is_alive "$1" && kill -KILL "$1" 2>/dev/null
  wait "$1" 2>/dev/null
}

# nginx finishes what it is sending (QUIT), then stops for good
lista_front_stop_proxy() {
  [ -n "$proxy_pid" ] || return 0
  lista_front_is_alive "$proxy_pid" && kill -QUIT "$proxy_pid" 2>/dev/null
  lista_front_wait_for "$proxy_pid" 5
}

lista_front_start_proxy() {
  lista_front_nginx -g 'daemon off;' &
  proxy_pid=$!
}

# Stops both (the app first, gracefully: it finishes what it is answering) and leaves with the app's status.
lista_front_stop() {
  lista_front_is_alive "$app_pid" && kill -TERM "$app_pid" 2>/dev/null
  lista_front_wait_for "$app_pid" 15
  lista_front_stop_proxy
  exit "$1"
}

# The proxy is dropped: the app starts again on port 3000 by itself (as until 16.11.2).
lista_front_give_up() {
  lista_front_say "$1: from now on the app answers port $LISTA_FRONT_PUBLIC_PORT itself (files through the app, as before)"
  trap - TERM INT
  # Never in the middle of the app's start-up (its migrations): it first finishes starting (5 minutes at most)
  wait_left=300
  while [ "$wait_left" -gt 0 ] && lista_front_is_alive "$app_pid" && ! wget -q -T 5 -O /dev/null "http://127.0.0.1:$LISTA_FRONT_APP_PORT/_api/v1/health/live" 2>/dev/null; do
    sleep 2
    wait_left=$((wait_left - 2))
  done
  lista_front_is_alive "$app_pid" && kill -TERM "$app_pid" 2>/dev/null
  lista_front_wait_for "$app_pid" 15
  lista_front_stop_proxy
  exec node /app/server/index.mjs
}

# Runs the app, behind the proxy when it can be used; returns only by leaving the container.
lista_run_app() {
  if ! lista_front_wanted; then
    exec node /app/server/index.mjs
  fi
  if ! lista_front_write_config || ! lista_front_nginx -t -q; then
    lista_front_say "its configuration failed the check above: the app answers port $LISTA_FRONT_PUBLIC_PORT itself"
    exec node /app/server/index.mjs
  fi
  set +e
  app_pid=
  proxy_pid=
  trap 'lista_front_stop 143' TERM
  trap 'lista_front_stop 130' INT
  HOST=127.0.0.1 PORT=$LISTA_FRONT_APP_PORT NITRO_HOST=127.0.0.1 NITRO_PORT=$LISTA_FRONT_APP_PORT \
    LISTA_FRONT_PROXY=nginx LISTA_FRONT_PROXY_STORAGE=$LISTA_FRONT_STORAGE node /app/server/index.mjs &
  app_pid=$!
  lista_front_start_proxy
  lista_front_say "nginx in front of the app (port $LISTA_FRONT_PUBLIC_PORT → 127.0.0.1:$LISTA_FRONT_APP_PORT; storage: ${LISTA_FRONT_STORAGE:-none})"
  is_checked=no
  restarts=0
  while :; do
    if ! lista_front_is_alive "$app_pid"; then
      wait "$app_pid" 2>/dev/null
      app_status=$?
      lista_front_say "the app stopped (status $app_status): the container stops too"
      lista_front_stop_proxy
      exit "$app_status"
    fi
    if ! lista_front_is_alive "$proxy_pid"; then
      wait "$proxy_pid" 2>/dev/null
      restarts=$((restarts + 1))
      [ "$restarts" -gt "$LISTA_FRONT_MAX_RESTARTS" ] && lista_front_give_up "nginx keeps stopping"
      lista_front_say "nginx stopped; started again ($restarts)"
      lista_front_start_proxy
    fi
    # Once the app answers on its own port, it must answer through the proxy too
    if [ "$is_checked" = no ] && wget -q -T 5 -O /dev/null "http://127.0.0.1:$LISTA_FRONT_APP_PORT/_api/v1/health/live" 2>/dev/null; then
      lista_front_answers "http://127.0.0.1:$LISTA_FRONT_PUBLIC_PORT/_api/v1/health/live" || lista_front_give_up "nginx does not pass requests to the app"
      is_checked=yes
      lista_front_say "checked: requests reach the app through nginx"
    fi
    sleep 2 &
    wait $!
  done
}
