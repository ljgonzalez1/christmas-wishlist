# Lista Navideña — app image (Nuxt 4). The same image runs two services: ROLE=app (pages, API v1, /media photos,
# /site files, /logs; 16.12.0: behind its own nginx, which serves the storage's public files straight) and
# ROLE=sentinel (watches the database, the API and the pages).
# Official Node on Alpine from the public ECR mirror (avoids Docker Hub limits); full ICU (time zones).
# Change NODE_IMAGE to use your own registry. No resource limits are assumed anywhere.
ARG NODE_IMAGE=public.ecr.aws/docker/library/node:22-alpine

# ---------- Build ----------
FROM ${NODE_IMAGE} AS build
# production (default, any capitalisation) = compiled server; any other value = sources for `nuxt dev`
ARG ENVIRONMENT=production
# enforce (default) or warn: what a broken dependency policy does to the build (see below)
ARG AUDIT_POLICY=enforce
WORKDIR /src
ENV NUXT_TELEMETRY_DISABLED=1 COREPACK_ENABLE_DOWNLOAD_PROMPT=0 CI=1
# Optional corporate CA ONLY during the build (it does not stay in the image):
#   docker build --secret id=ca,src=/path/ca.crt .
RUN --mount=type=secret,id=ca,required=false \
    if [ -s /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca; fi; \
    corepack enable && corepack prepare yarn@4.19.0 --activate
# postinstall (nuxt prepare) needs the whole project
COPY . .
# yarn.lock is honoured as is; if it is out of date (dependencies changed without running `yarn install`), it is
# updated INSIDE the image with a warning — run `yarn install` once and commit yarn.lock to make builds reproducible.
# 16.13.1: the production dependencies are audited (every severity) and the policy is applied after the build:
# packages of "dependencies" without advisories, every other package of the production tree only with low ones
# (scripts/audit-policy.mjs). A broken policy stops the build (the site keeps running the previous images);
# --build-arg AUDIT_POLICY=warn builds anyway. Without access to the registry's audit the build goes on, warned.
# The report and the list of packages inside the image stay in /app (dependency-audit.txt, runtime-packages.txt).
# --no-deprecations keeps package retirement notices out of the vulnerability policy; security advisories remain checked.
# The 1M common-passwords dictionary is downloaded here (optional: without network it is simply missing).
# The result goes to /out: the compiled server (production) or the whole project with its dependencies (development).
RUN --mount=type=secret,id=ca,required=false \
    if [ -s /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca; fi; \
    . docker/common/lista-lib.sh; mode=$(lista_environment_mode "$ENVIRONMENT"); echo "Building for: $mode"; \
    ( yarn install --immutable \
      || { echo "WARNING: yarn.lock is out of date; resolving it inside the image (run 'yarn install' and commit yarn.lock)"; \
           YARN_ENABLE_IMMUTABLE_INSTALLS=false yarn install; } ) \
 && { yarn npm audit --environment production --recursive --severity low --no-deprecations --json > /tmp/audit.ndjson; \
      echo "$?" > /tmp/audit.status; } \
 && mkdir -p data && node scripts/fetch-password-dictionary.mjs data \
 && if [ "$mode" = "production" ]; then \
      yarn build && find .output -name '*.map' -delete \
      && node scripts/audit-policy.mjs /tmp/audit.ndjson "$(cat /tmp/audit.status)" .output/server/node_modules \
           .output/dependency-audit.txt .output/runtime-packages.txt "$AUDIT_POLICY" \
      && mv .output /out && mv data /out/data && cp -R server/assets/site /out/site-assets \
      && cp -R server/card-art /out/card-art; \
    else \
      node scripts/audit-policy.mjs /tmp/audit.ndjson "$(cat /tmp/audit.status)" node_modules dependency-audit.txt '' warn \
      && cd / && mv /src /out; \
    fi \
 && echo "$mode" > /out/.build-mode

# ---------- Runtime (production: only Node + Nitro's output; no yarn, no sources) ----------
FROM ${NODE_IMAGE}
# 16.7.0 backups: pg_dump and psql of the same major version as the bundled database (PostgreSQL 17)
ARG PG_CLIENT_PACKAGE=postgresql17-client
# 16.12.0: nginx, the front proxy that serves the storage's public files straight (docker/app/front-proxy.sh)
RUN (for attempt in 1 2 3; do apk add --no-cache tini nginx ${PG_CLIENT_PACKAGE} && exit 0; echo "apk: mirror busy, retrying" >&2; sleep 5; done; exit 1) \
 && nginx -v \
 && addgroup -S -g 10001 app && adduser -S -D -H -u 10001 -G app -s /sbin/nologin app \
 && pg_dump --version && psql --version \
 && mkdir -p /logs /data/files /var/lib/lista-keys \
 && chown app:app /logs /data/files /var/lib/lista-keys && chmod 700 /var/lib/lista-keys
WORKDIR /app
COPY --from=build --chown=root:root /out /app
COPY --chown=root:root --chmod=755 docker/common/lista-lib.sh /usr/local/lib/lista/lista-lib.sh
COPY --chown=root:root --chmod=755 docker/app/entrypoint.sh /usr/local/bin/lista-entrypoint
COPY --chown=root:root --chmod=644 docker/app/front-proxy.sh /usr/local/lib/lista/front-proxy.sh
COPY --chown=root:root --chmod=644 docker/app/nginx.conf docker/app/nginx-storage-file.conf /etc/lista/
# Development only: the folders `nuxt dev` writes to belong to the app user (production writes none of them)
RUN if [ "$(cat /app/.build-mode)" = "development" ]; then \
      mkdir -p /app/.nuxt /app/.data /app/node_modules/.cache /app/node_modules/.vite \
      && chown -R app:app /app/.nuxt /app/.data /app/node_modules/.cache /app/node_modules/.vite; \
    fi
# No --max-old-space-size: Node sizes its heap from the memory it actually has (works with or without limits)
# UV_THREADPOOL_SIZE: image work (sharp) runs on Node's thread pool, like file reads, DNS lookups and password
# hashing; 4 threads (Node's default) let two pictures being drawn stall every request behind them
ENV NODE_ENV=production \
    UV_THREADPOOL_SIZE=16 \
    HOST=0.0.0.0 PORT=3000 NITRO_HOST=0.0.0.0 NITRO_PORT=3000 \
    SITE_ASSETS_DIR=/app/site-assets \
    CARD_ART_DIR=/app/card-art \
    FILES_DIR=/data/files \
    LOG_DIR=/logs \
    LISTA_KEYS_DIR=/var/lib/lista-keys \
    KEYS_DIR=/var/lib/lista-keys \
    HOME=/tmp
USER app
EXPOSE 3000
# The app's own check includes its database; the sentinel's service overrides it with the liveness check
HEALTHCHECK --interval=30s --timeout=5s --start-period=180s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/_api/v1/health || exit 1
ENTRYPOINT ["/sbin/tini", "--", "/usr/local/bin/lista-entrypoint"]
