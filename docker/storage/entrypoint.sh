#!/bin/sh
# Garage, single node: its keys (S3 access key "GK…", secret, RPC secret) come from the keys volume — generated
# once, readable by the app so the setup can offer them. The key and the assets bucket are created on the first
# start (--single-node --default-bucket); the key may also create buckets, so the app makes the other three at the
# setup's end (profiles, gifts, app). Data and metadata live in /var/lib/garage. 16.12.0: the website endpoint (port
# 3902, internal) serves the public buckets' files to the app container's front proxy.
set -eu
. /usr/local/lib/lista/lista-lib.sh

lista_prepare_keys_dir
lista_ensure_secret STORAGE_ACCESS_KEY 16 GK
lista_ensure_secret STORAGE_SECRET_KEY 32
lista_ensure_secret STORAGE_RPC_SECRET 32
bucket="${STORAGE_BUCKET_ASSETS:-assets}"
region="${STORAGE_REGION:-garage}"
config="$GARAGE_DIR/garage.toml"
mkdir -p "$GARAGE_DIR/meta" "$GARAGE_DIR/data"
# Every address, IPv6 included ("[::]" also takes IPv4), unless the kernel has no IPv6 (an LXC or host booted with
# ipv6.disable=1): Garage would stop at once with "address family not supported", so it listens on IPv4 only.
listen="[::]"
[ -e /proc/net/if_inet6 ] || listen="0.0.0.0"
cat > "$config.tmp" <<CONFIG
metadata_dir = "$GARAGE_DIR/meta"
data_dir = "$GARAGE_DIR/data"
db_engine = "sqlite"
replication_factor = 1
rpc_bind_addr = "$listen:3901"
rpc_public_addr = "127.0.0.1:3901"
rpc_secret = "$STORAGE_RPC_SECRET"

[s3_api]
s3_region = "$region"
api_bind_addr = "$listen:3900"
root_domain = ".s3.garage.localhost"

[s3_web]
bind_addr = "$listen:3902"
root_domain = ".web.garage.localhost"
index = "index.html"

[admin]
api_bind_addr = "$listen:3903"
CONFIG
chmod 600 "$config.tmp" && mv -f "$config.tmp" "$config"

# 16.13.0: one log line per request only for problems (every photo is read straight from here now)
export RUST_LOG="${RUST_LOG:-garage=info,garage_api_common=warn,garage_web=warn}"
export GARAGE_DEFAULT_ACCESS_KEY="$STORAGE_ACCESS_KEY" GARAGE_DEFAULT_SECRET_KEY="$STORAGE_SECRET_KEY" GARAGE_DEFAULT_BUCKET="$bucket"
/garage -c "$config" server --single-node --default-bucket &
pid=$!
trap 'kill -TERM "$pid" 2>/dev/null' TERM INT
# Once it answers: the app's key may create buckets (idempotent; retried while the node starts)
attempt=0
until /garage -c "$config" key allow --create-bucket "$STORAGE_ACCESS_KEY" >/dev/null 2>&1; do
	attempt=$((attempt + 1))
	if [ "$attempt" -ge 90 ] || ! kill -0 "$pid" 2>/dev/null; then echo "storage: the key could not be allowed to create buckets" >&2; break; fi
	sleep 1
done
# 16.12.0: the system files' bucket is served by address on the website port (3902, never published: only the app
# container's front proxy reaches it); the app opens the profiles and gifts buckets the same way (S3 PutBucketWebsite).
# Not fatal: without it those files simply keep going through the app.
/garage -c "$config" bucket allow --read --write --owner "$bucket" --key "$STORAGE_ACCESS_KEY" >/dev/null 2>&1 || true
/garage -c "$config" bucket website --allow "$bucket" >/dev/null 2>&1 || echo "storage: the bucket $bucket is not open on the website port (its files keep going through the app)" >&2
# A signal interrupts the first wait: wait again for Garage to finish its shutdown
wait "$pid" || status=$?
kill -0 "$pid" 2>/dev/null && { wait "$pid" || status=$?; }
exit "${status:-0}"
