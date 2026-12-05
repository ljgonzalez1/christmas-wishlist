# Bundled S3-compatible storage: Garage (single node, no replication) with a tiny shell added, so its entrypoint
# can take its keys from the shared "keys" volume (generated once) and write its configuration.
ARG BUSYBOX_IMAGE=public.ecr.aws/docker/library/busybox:1.37-musl
ARG GARAGE_IMAGE=dxflrs/garage:v2.6.0
FROM ${BUSYBOX_IMAGE} AS tools

FROM ${GARAGE_IMAGE}
COPY --from=tools /bin/busybox /bin/busybox
RUN ["/bin/busybox", "--install", "-s", "/bin"]
COPY --chmod=755 docker/common/lista-lib.sh /usr/local/lib/lista/lista-lib.sh
COPY --chmod=755 docker/storage/entrypoint.sh /usr/local/bin/storage-entrypoint
ENV LISTA_KEYS_DIR=/var/lib/lista-keys GARAGE_DIR=/var/lib/garage
VOLUME /var/lib/garage
EXPOSE 3900 3902
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=5 \
  CMD wget -q -O /dev/null http://127.0.0.1:3903/health || exit 1
ENTRYPOINT ["/bin/sh", "/usr/local/bin/storage-entrypoint"]
