#!/bin/sh
# App and sentinel containers (same image). Checks that the image was built for the same ENVIRONMENT, then starts
# Nuxt: the compiled server (production; 16.12.0: behind its front proxy, see front-proxy.sh) or `nuxt dev` (anything
# else). The app generates its missing keys itself
# (KEYS_DIR, the "keys" volume) and, on the first run, prints the setup code: open the site to finish the setup.
set -eu
. /usr/local/lib/lista/lista-lib.sh

role=$(printf '%s' "${ROLE:-app}" | tr 'A-Z' 'a-z')
mode=$(lista_environment_mode "${ENVIRONMENT:-production}")
built=$(cat /app/.build-mode)
if [ "$mode" != "$built" ]; then
  echo "ENVIRONMENT means '$mode' but this image was built for '$built'. Rebuild it: docker compose up -d --build" >&2
  exit 1
fi

if [ "$mode" = "production" ]; then
  # 16.12.0: the app (not the sentinel) runs behind its own front proxy when it can (docker/app/front-proxy.sh)
  if [ "$role" = "app" ] && [ -r /usr/local/lib/lista/front-proxy.sh ]; then
    . /usr/local/lib/lista/front-proxy.sh
    lista_run_app
  fi
  exec node /app/server/index.mjs
fi

if [ "$role" = "sentinel" ]; then
  echo "[sentinel] development mode: the sentinel stays idle (it only runs with ENVIRONMENT=production)"
  exec tail -f /dev/null
fi
export NODE_ENV=development NUXT_TELEMETRY_DISABLED=1 SITE_ASSETS_DIR=/app/server/assets/site CARD_ART_DIR=/app/server/card-art
cd /app
exec node_modules/.bin/nuxt dev --host 0.0.0.0 --port 3000
