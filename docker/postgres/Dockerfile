# PostgreSQL 17 on Alpine (~64 MB on disk vs ~270 MB for the official image, which ships LLVM/JIT).
# Built from the project root (docker-compose.yml: context ".") to share docker/common/lista-lib.sh with the app.
ARG ALPINE_IMAGE=public.ecr.aws/docker/library/alpine:3.22
FROM ${ALPINE_IMAGE}
RUN (for attempt in 1 2 3; do apk add --no-cache postgresql17 su-exec tzdata && exit 0; echo "apk: mirror busy, retrying" >&2; sleep 5; done; exit 1) \
 && mkdir -p /run/postgresql /var/lib/postgresql/data /etc/postgresql /var/lib/lista-keys \
 && chown -R postgres:postgres /run/postgresql /var/lib/postgresql \
 && chown 10001:10001 /var/lib/lista-keys && chmod 700 /var/lib/lista-keys \
 && chmod 2775 /run/postgresql
COPY docker/postgres/tuning.conf /etc/postgresql/tuning.conf
COPY --chmod=755 docker/common/lista-lib.sh /usr/local/lib/lista/lista-lib.sh
COPY --chmod=755 docker/postgres/entrypoint.sh /usr/local/bin/entrypoint.sh
ENV PGDATA=/var/lib/postgresql/data LANG=C.UTF-8 LISTA_KEYS_DIR=/var/lib/lista-keys
VOLUME /var/lib/postgresql/data
EXPOSE 5432
STOPSIGNAL SIGINT
# Runs as the postgres OS user: a root health check through the socket would be rejected by peer authentication
# and fill the log with "Peer authentication failed for user postgres".
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=5 \
  CMD su-exec postgres pg_isready -q -h /run/postgresql -d postgres || exit 1
ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
