# Operations runbook (v15)

Four pieces: **app** (Nuxt, one process), **db** (PostgreSQL), **storage** (Garage, S3 for the photos — or any S3,
or a folder) and **sentinel** (the app image with `ROLE=sentinel`, watching the others). The **keys** volume holds the
generated keys (including `VAPID_KEYS`, the push-notification key pair), the setup code and `bootstrap.json` (database
and storage connections). No replicas, no backups and no automatic failover by design:
this page covers what to look at and how to recover by hand.
Deployment itself is in [DEPLOY.md](../DEPLOY.md).

## Where to look

| What | Docker Compose | Native |
|---|---|---|
| Is each piece up? | `docker compose ps` (db, storage, app and sentinel have health checks) | `systemctl status lista-navidena lista-navidena-sentinel postgresql` / `rc-status` |
| Outage e-mails | the app (database) and the sentinel (database, API, pages), each check at most 24 a day, one an hour, 30 min after setup for the sentinel: `docker compose logs sentinel` | `journalctl -u lista-navidena-sentinel` |
| App output | `docker compose logs -f app` | `journalctl -fu lista-navidena` / syslog |
| App log file and archives | *Admin → System → Logs* (*View* / *Download*: a copy at `…/cdn/_logs/<random uuid>.log`, valid 24 h); each problem of the log opens with its lines | same, files in `LOG_DIR` |
| Health of the database and the photo storage, deployment ID | *Admin → System* | same |
| Addresses, proxies, CORS, storage, database | *Admin → Infrastructure* (each part saved on its own; storage and database tested first) | same |
| The setup code (fresh install only; deleted once installed) | `docker compose logs app \| grep FIRST-RUN` or `cat /var/lib/lista-keys/SETUP_CODE` in the app | `journalctl -u lista-navidena \| grep FIRST-RUN` or `KEYS_DIR/SETUP_CODE` |
| Problems the app could not solve by itself | *Admin → System → Alerts* (the full log; new problems are e-mailed as one digest at most every `ALERT_EMAIL_MIN_INTERVAL_MINUTES` and `ALERT_EMAILS_PER_DAY` times a day, after `ALERT_GRACE_MINUTES` of uptime) | same |
| Real client IPs behind proxies | *Admin → Activity* | same |
| Disk usage of the storage, logs and the database | *Admin → System* (alert at ≥ 90 %) | same |
| Health endpoint | `curl -s http://127.0.0.1/api/v1/health` (`{"ok":true}`) | `curl -s http://127.0.0.1:3000/api/v1/health` |
| Push notifications | *Admin → Settings → Push notifications* (switch); failures appear in the log as `web push not delivered` (with the push service's status); *Settings → Notifications → Send a test* on a phone | same |
| Migration history | `SELECT version, checksum, applied_at FROM schema_migrations` (one row per file; the app refuses a history it does not recognise) | same |

The log file `lista.log` grows to `LOG_FILE_MAX_MB`, then its oldest `LOG_CHUNK_MB` are compressed into a
time-stamped `.tar.gz`; `LOG_ARCHIVES` archives are kept. The admin opens them from *Admin → System*: the chosen
file is copied to the file store as `_logs/<random uuid v4>.log` (or `.tar.gz`) and served on the photo address,
never listed, cached or indexed; a newer copy of the same file replaces it and the clean-up job deletes it after 24
hours (`store_files`). There is no `/logs` page any more (it used HTTP Basic and ended in redirect loops behind some
proxies).

Image work (sharp) runs on Node's thread pool, shared with file reads, DNS lookups and password hashing: the Docker
image and the systemd unit set `UV_THREADPOOL_SIZE=16`, and at most 4 pictures (requests) plus 1 (background
pictures) are worked on at once. A native install started another way should set the same variable.

## What users see when something is down

| Down | What happens |
|---|---|
| app (starting) | API and photos answer 503 "come back in a moment" until the start-up ends. |
| app (crashed) | Nothing answers on the published port until Docker / systemd / OpenRC restart it (seconds). |
| db | Pages and API answer 503 "system unstable"; a banner tells everybody to come back later. The app reconnects by itself (push notifications resume and send what was missed). The admin gets outage e-mails from the app and from the sentinel. |
| the member's connection | A thin red bar: what they see is the copy saved on the device; changes are disabled until it comes back. A flaky link shows "unstable" and requests are retried. |
| sentinel | Nothing visible to users; outage e-mails from the sentinel stop (the app still mails database outages). |
| photo storage (Garage/S3 down, not writable or disk full) | Uploads fail and photos may not load; the banner says so; the admin gets an alert. Everything else works. |
| a reverse proxy of yours | Nothing answers on the public name; the site still answers on its published port. |

## Deployment ID

Shown in *Admin → System* with the code hash and the schema hash. It changes only when the code, the database schema
or the database itself (its seed row) changes. When it changes: every session is closed, e-mailed links issued before
stop working, the service worker deletes its caches and every open browser drops its storage and reloads once. A
restart, a new domain or a new IP never change it.

## Recovery

| Situation | What to do |
|---|---|
| Forgotten admin password | `ADMIN_RESET_PASSWORD=<new>` in `.env`, restart the app (every admin session ends), sign in, remove the line and restart. |
| A member forgot the password and has no e-mail | *Admin → Accounts → (person) → Set password* (must follow the policy) with "must change password". |
| Nobody can choose a password ("incomplete evaluation") | A heuristic library or a blocking dictionary failed: *Admin → Passwords* shows the status of each one in the tester. Switch the failing heuristic off, or the failing list (a missing 1M file, or no route to api.pwnedpasswords.com). |
| A member is locked out of sign-in | Five wrong passwords lock the account for 30 seconds; it unlocks by itself. A leading `@` typed in the username is ignored. |
| Everybody shares one IP in *Activity*, rate limits hit the whole family | A proxy of the chain is missing from that part's trusted proxies (*Admin → Infrastructure*; DEPLOY.md → Reverse proxies). |
| A key may have leaked | *Administration → Infrastructure → Site keys*: replace `JWT_SECRET` (everyone signs in again, e-mailed links stop working) or `SETTINGS_KEY` (mail secrets re-encrypted). Keys set in `.env` change only there. The sentinel picks the new key up within 30 s. |
| "Wrong password" when saving addresses, storage or database | Those changes ask for the admin's current password again (bottom of each card). |
| Locked out after changing addresses | The panel refuses a save that drops the address in use; if a proxy or DNS change did it, open the site through `http://<host>:<HTTP_PORT>` with an address still listed, or the internal `http://app:3000` from the host (`docker compose exec app wget -qO- …`). |
| Moving photos to another storage | Copy the objects (e.g. `rclone copy` between the buckets, or the folder), then save the new storage in *Admin → Infrastructure* (it is tested before saving). |
| An alert keeps coming back | Fix its cause (the technical detail says which piece failed), then *Admin → System → Alerts → Dismiss*. |
| Database volume lost | Restore your own copy (`pg_restore` into the empty database before starting the app). Without one: stop the app, delete `bootstrap.json` from the keys volume (keep the key files) and start it: the setup runs again on the empty database. |
| Photos lost | Start with an empty `storage` volume (Garage recreates its bucket): gifts and profiles show placeholders until photos are uploaded again. |
| Bad update | Restore the database dump taken before the update **and** put the previous version's files back, then `docker compose up -d --build`. An older version refuses a database migrated by a newer one (unknown migration): it never runs on a schema it does not know. |
| "Database … not recognised" at start-up | The database is not a 13.x one (v12 or earlier, tables without history) or a migration file was edited. Use a new, empty database for 13; restore the right version's files if a migration was changed. |
| Push notifications stopped for one person | Their browser dropped the subscription (the push service answers 404/410 and the row is deleted) or refused ten pushes in a row (the daily cleanup forgets it): opening the site again subscribes the device again. |
| Push notifications stopped for everybody | The switch is off, the site lost HTTPS, outbound HTTPS to the push services is blocked, or `VAPID_KEYS` was lost (a new pair is generated and every device subscribes again on its next visit). |
| The `keys` volume lost | Without `PASSWORD_PEPPER` no password works, without `JWT_SECRET` every session ends, without `SETTINGS_KEY` the mail secrets must be typed again, without `bootstrap.json` the app asks for the setup again, and a database that already has an administrator refuses it ("already installed"). Keep a copy of the volume (below) and restore it. |
| Outage e-mails do not arrive | Mail off or log only, no admin e-mail, the check already mailed in the last hour (or 24 times today), or the sentinel's setup delay (30 min) is not over. |
| "The sign-up code never came" | The code screen shows the sender (*Admin → Mail* → sender name and address): the person should search for it, including spam. A code lasts 30 minutes; a new one can be asked for every 2 minutes and replaces the previous one. *Admin → Activity → Mail* shows whether it left. |
| Approve/Reject from the e-mail only shows a confirm button | The mail client opened it without a user-activated navigation (an in-app viewer or an old browser): press the button. Scanners and previews never change anything. |
| E-mail pictures missing | They travel inside the message; if a client still hides them, the coloured badges with text stand in. A picture the server cannot read is left as a link to `/site/`. |

## Checking a site

- `TEST_BASE_URL=https://<site> yarn test:smoke`: read-only checks of a running site (health, setup gate, pages and
  their security headers, default pictures, private routes, anti-CSRF marker, payload limits). Exit code 0 = fine.
- `yarn test:docker`: a new version tried on a temporary stack before touching the real one.

## Backups (16.7.0; portable since 16.9.0)

*Administration → Backups*: a backup now (any time) or automatic ones (off by default; daily/weekly/monthly at a time
of the site's zone, 04:20 by default). Each is one ZIP (deflate 9) in the bucket `bak` (`STORAGE_BUCKET_BACKUPS`):
`manifest.json`, `database/backup_completo_<UTC time>.sql` (pg_dump of the app schema) and `storage/<bucket>/<key>`
for every file of the four buckets. While the database and the files are copied the site is in maintenance (at most
`BACKUP_FREEZE_MAX_SECONDS`, 300): requests that would touch the database answer "maintenance", background work is
held and the tables are SHARE-locked in one REPEATABLE READ transaction whose snapshot pg_dump uses. Every limit opens
the site by itself (the gate's own end, `lock_timeout`, `idle_in_transaction_session_timeout`, a lost connection).
The job log is in the panel and in the app log (`backup job`). Work files: `<FILES_DIR>/backup-work` (emptied at
every start).

Restore (panel only): a backup of this very version with the same migrations (manifest and dump checked), read
entirely first; then a temporary backup of the current state, changed files written, and one psql transaction that
renames `public` aside, loads the dump into a new `public`, checks rows/migrations/admin, carries over `backups`,
the schedule and the admin's session, drops the old schema and commits. Any failure rolls back and puts the files back.

**Since 16.9.0 a backup also carries the keys** (`keys/keys.json`, SHA-256 in the manifest): `JWT_SECRET`,
`PASSWORD_PEPPER`, `SETTINGS_KEY`, the web-push pair and, for reference, `POSTGRES_PASSWORD` and the storage keys — so
it is as secret as `.env`. A backup restores on another machine like a machine move: install the same version there,
run the setup, *Upload backup*, *Restore*. After the restore is verified the data keys are adopted (written to the
`keys` volume when `.env` does not fix them; when `.env` fixes other values the data is made to fit: mail secrets
sealed again, passwords still accepted with the restored pepper and re-hashed at the next sign-in); the containers keep
their own database and storage keys. Everybody signs in again — the admin with the credentials of the original
installation. Keeping a copy of the `keys` volume (below) is still a good idea; the older backups (16.7.0, 16.8.0)
carry no keys and only restore on their own version anyway.

## Copies you make yourself

Besides the panel's backups, you can take copies from outside:

```sh
# Database (logical dump, consistent, while running)
docker compose exec -T db su-exec postgres pg_dump -Fc -d lista > lista-$(date +%F).dump
# Photos in Garage (stop the storage service for a consistent copy)
docker compose stop storage && docker run --rm -v lista-navidena_storage:/s:ro -v "$PWD":/out alpine tar czf /out/storage-$(date +%F).tar.gz -C / s && docker compose start storage
# Generated keys and the connections (keep them safe: they unlock every password)
docker run --rm -v lista-navidena_keys:/k:ro -v "$PWD":/out alpine tar czf /out/keys-$(date +%F).tar.gz -C / k
```

Restore: create the empty stack, untar the `keys` and `storage` volumes while the app is stopped, then
`pg_restore -d lista` the dump before the first app start.

## Maintenance and connectivity (v14)

- **Maintenance** (*Administration → Settings*): members keep browsing the copies saved on their devices under a
  blue banner; their browsers only poll `/api/v1/health`, which answers from memory without touching the database.
  The admin (and impersonation sessions) keep working normally. Turning it off: within ~15 s every member's page
  turns green, reloads its data and the banner disappears.
- **Connection timings** (same page): checks before "offline", seconds between them, minutes the red message stays
  open, seconds a passing problem is shown, the slow threshold and the minimum gap between slow notices.
- **Who gives what money**: *Administration → Activity → Money and gift cards* (members never see it).

