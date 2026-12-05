# Changelog

All notable changes to Lista Navideña. Dates are in America/Santiago.

## 16.14.1 — 2026-12-05

Message 56. Code only on top of 16.14.0: no migration, no new variable, same hardware.

- **Fewer, slightly bigger request screens for several gifts** (`app/utils/gift-request/route.ts`,
  `isCompactRequest`). In a pack and its groups, a list of options or of gift cards, or one more gift for a group or a
  pack: an item takes two screens instead of three — *The gift*, then *Where can it be bought?* (`itemMore`) with its
  stars in one row (`PriorityPicker compact`) and its size, category, description and second-hand folded at the end
  (`RequestMoreDetails`: it opens by itself when the admin requires or recommends one of them, when one has something
  or is wrong) — and a gift card one screen instead of two (`cardWhole`: company, link, amount, stars; its description
  folded). Each merged screen checks the fields of both screens it joins. A gift on its own keeps its five steps; with
  no shop or price asked the details screen stays (the stars are never skipped). A pack with an item, a gift card and
  a group of two items goes from 20 dots to 16; two options from 9 to 7.
- **A group of options or a combined gift is one gift wherever gifts are counted.** Reminders (`countOpenWishes`, the
  bell notifications per stage and the reminder e-mails: "you have 4 distinct gifts"), the own list's tabs ("Things I
  want", "Received"), "Already claimed" / "You give", "Requested gifts" on the reservations page, the home summary
  (what one gives and what is left to buy), and the admin's accounts list, member view (`countOwnedWishes`), figures
  and gift list (`AdminGiftRow.groupId`, optional: "N gifts (M rows: each option or element of a pack)"). The family
  list already counted this way. The list's technical ceiling (`MAX_GIFTS_PER_USER`, 200 rows) is unchanged; its
  message now says it counts elements. Reminder texts speak of distinct gifts.
- Small: the folded details' title never hyphenates.
- Tests: `tests/unit/v16-14-1-request-screens.test.ts`, `tests/unit/v16-14-1-counts.test.ts`,
  `tests/integration/v16-14-1-counts.test.ts` (3 options, a pack, an item and money count 4 in the reminders, the
  family list and the admin; another pack makes 5); the 16.14.0 route tests follow the merged screens.
- Validation: lint, vue-tsc, 520 unit tests, 49 integration tests against the built app, the database scenario and
  the upgrade test, `yarn install --immutable`, `yarn npm audit` (nothing at any severity), the pack and the options
  walked in Chrome at 320 and 390 px, and every page checked for hydration warnings and overflow.

## 16.14.0 — 2026-12-05

Message 55. A non-breaking upgrade of 16.13.1-hotfix-4 (production runs 16.13.0, which it upgrades in place). One
small migration that only changes rules; no new variables; editing a gift keeps its form.

- **Asking for a gift, step by step** (`app/components/gift/request/`, `app/utils/gift-request/`,
  `app/composables/gift-request*.ts`). It replaces the long form for new gifts, as the setup does: on top, where the
  request goes ("Regalo / Pack"), "Step X of Y · Item 4 · Brushes" and the dots, always joined by the line — walked
  (✓), current (ringed) and foreseen. The route is predicted from the answers and changes with them; a screen whose
  every field and question is hidden has no dot and *Next* skips it; past 24 dots each one takes an equal slot so the
  row never overflows. Below: Cancel, Back and the screen's action, locked until the screen is complete (trying it
  shows what is missing; recommended fields are pointed out once). Screens: what (kind and mode on one screen) → the
  gift (name, photos, units) → where (link or shop, price, sale price, "+ another place") → details (variant,
  category, notes, stars, second-hand) → review; money is one screen, a gift card two (company and link, then the
  amount: "Surprise me" or a range). Lists ("one among several options", "one gift card among several") add entries
  with "+ Add another…". The same request opens from a group's "Add an option" and a combined gift's "Add an
  element", placed there already.
- **Packs** (combined gifts) gather gifts, **money (once) and gift cards**, and groups that go all together (× whole
  sets) or offer some options (with or without repeating); **each group may hold money once and gift cards too**.
  Each item is included or "nice to have, may be missing"; items are arranged with arrows, edited or removed. The
  pack is created with the existing endpoints (each gift with its request key, then its structure), so a retry never
  duplicates anything and a failure leaves the choice of keeping or removing what was saved.
- **Giving a pack** asks the amount of its money and of each gift card inside their ranges ("Surprise me": any
  amount; budgets count its minimum until chosen). `POST /api/v1/gift-groups/:id/set-claim` takes `amounts` (per
  unit); the reservation keeps the total of all its units. Money inside a pack is given with it, never pledged alone
  (`errors.setWhole`); a pack's money and gift cards are never options of a group of options.
- **Admin**: *Settings → Fields → Steps when asking for a gift* (`gift_request_modes`): second shop, sale price,
  "Surprise me", pack name, group name, "essential?", repeating an option and the cards of one gift card in a pack —
  each hidden, optional, recommended or required as it applies. Defaults: pack name required, the cards of a gift
  card hidden, the rest shown/optional. Missing or unknown values fall back to the defaults (nothing is written
  until the admin saves).
- **Migration `016_15_pack_contents`** (rules only, milliseconds, no row touched): a grouped gift keeps
  `quantity = 1` (now for money and gift cards too); `gifts_group_guard`, `gift_groups_kind_guard`,
  `gift_reservations_guard` and `money_pledges_guard` accept money and gift cards inside a combined gift only, require
  their amount (at least the minimum × units) and refuse pledges on a pack's money. `current.sql` carries the same.
- Fixes found on the way: the chosen price of a given pack counts its money and gift cards; joining a pack somebody
  gives answers `errors.setGiven` (409) instead of a database error (500); options asked without repetition become
  distinct alternatives (they could be picked twice); the combined chip fits narrow cards (short text, full text as
  tooltip); on-screen amounts never break inside the number; an unnamed gift card shows its company; choice emojis
  keep their box at 320 px; a refusal with nothing saved is shown without "retry".
- **Size**: the request's screens are a chunk of their own (≈ 40 KB, ≈ 10 KB gzip), fetched while the device is idle
  and precached by the service worker; the layout chunk went from 151 KB to 113 KB. Translations add ≈ 7 KB per
  language to the entry chunk (the existing chunk-size warning is unchanged).
- **Dependencies**: `minimatch` 11.0.10 (`readdir-glob/minimatch` resolution; 11.0.6–11.0.9 have the low advisory
  GHSA-3924-r96c-gp9w). The lockfile is synchronised (`yarn install --immutable` passes) and `yarn npm audit --all
  --recursive --severity low` reports nothing.
- Code health: ESLint is clean across the project (pre-existing findings fixed: unused imports and parameters, a
  dynamic `delete`, useless initial assignments, one-line multi-statement test helpers); vitest resolves `~`; the
  create schema checks the sale price with the link it has; integration tests that predated 16.5's edit locks, 16.11's
  "above the maximum after confirming" and the 180 s closing grace now expect them. New tests: request route and
  packs (unit), packs with money and gift cards end to end (integration), and the database scenario for 16.14.
- Not included: 16.13.2 of the previous conversation (not among the attached versions). If it is merged later, its
  migration must be renumbered after `016_15_pack_contents`.
- Validation: lint (ESLint and the repository checks), vue-tsc, 513 unit tests, 48 integration tests against the
  built app, the database scenario (new installation and every migration) and the upgrade test, the production
  backup (16.13.0) restored and opened by this build (`016_15` applied, ready, data unchanged), and the request walked
  in Chrome at 320, 360, 390, 740 px and desktop (no hydration warning, no overflow).

## 16.13.1-hotfix-4 — 2026-12-03

- The hotfix 3 log confirms successful client, SSR and Nitro compilation. The final dependency policy stopped
  the image on two moderate minimatch advisories and a whatwg-encoding retirement notice.
- Add the targeted resolution `readdir-glob/minimatch: 11.0.9`. The affected 10.2.6 came only through
  readdir-glob 3.0.0 in the supplied lockfile. Both reported advisories are fixed in 11.0.8 or earlier, and
  11.0.9 is already present elsewhere in that lockfile. This deliberately overrides that parent's ^10 range;
  the upstream readdir-glob 3.0.0 and 4.0.0 src/index.ts files are byte-identical, and upstream 4.0.0 uses
  minimatch ^11.0.1. The selected minimatch version supports Node 20 or >=22, including this image's Node 22.
- Add Yarn's `--no-deprecations` option to the Docker audit and the manual audit script. A retirement notice
  alone is not a security advisory. No package or advisory is excluded from the security scan, and the existing
  severity rules and `AUDIT_POLICY=enforce` remain unchanged. This does not assert that a deprecated package
  is secure; actual security advisories for it are still checked.
- Other changes are the release identifiers, corresponding test expectation and this entry. No changes to
  SSR configuration, app/database/storage source, migrations, volumes or the existing dependency policy parser.
  Preserve your own .env and use v16.13.1-hotfix-4 for the three image tags when building the complete release.
- The old lockfile remains unmodified here: the registry is blocked and Docker is absent. Synchronize it on
  the build host with Node 22 / Yarn 4.19.0, preserving existing resolutions, then test the resulting build.
  For a host without Node, run this from the project root before the normal Docker Compose build:

  ```sh
  docker run --rm -v "$PWD:/src" -w /src public.ecr.aws/docker/library/node:22-alpine \
    sh -ec 'YARN_ENABLE_IMMUTABLE_INSTALLS=false corepack yarn install --mode=update-lockfile'
  docker compose --progress=plain build --pull
  ```

  This writes yarn.lock back to the source directory without linking node_modules or running postinstall.
  If skipped, the existing Dockerfile fallback still resolves the lock inside the image.
- Validation here covers the narrowly scoped manifest change, the exact Docker audit invocation, unchanged
  enforcement rules, the unchanged SSR fix, release consistency, migration integrity and ZIP contents. Upstream
  sources were checked for API compatibility; a full install, fresh registry audit, Docker build and runtime
  test could not be run here, so a successful image build is not claimed.
- References: [glob-parts advisory](https://github.com/advisories/GHSA-g3hv-75wg-m249),
  [escape advisory](https://github.com/advisories/GHSA-c859-jr93-m5j4),
  [Yarn audit options](https://yarnpkg.com/cli/npm/audit),
  [readdir-glob 3 source](https://github.com/Yqnn/node-readdir-glob/blob/v3.0.0/src/index.ts),
  [readdir-glob 4 source](https://github.com/Yqnn/node-readdir-glob/blob/v4.0.0/src/index.ts),
  [minimatch 11.0.9 manifest](https://github.com/isaacs/minimatch/blob/v11.0.9/package.json).

## 16.13.1-hotfix-3 — 2026-12-03

- The hotfix 2 build log confirms that dependency installation and client bundling completed. SSR bundling then
  failed with `INVALID_EXTERNAL_ID`: `unctx/dist/index.mjs` was both bundled and externalized by different imports.
  Set `vite.ssr.noExternal: ['unctx']` in `nuxt.config.ts` so this context runtime stays bundled consistently.
  This is the only functional change relative to hotfix 2. SSR and both async-context settings remain enabled;
  dependency versions, Yarn settings, Dockerfiles, audit enforcement, database/storage code and migrations stay as is.
- Update the release identifiers and the corresponding test expectation. Keep your own `.env`; update its three
  image tags to `v16.13.1-hotfix-3` if using the complete release and rebuild all images as before.
  Alternatively, apply only the `vite.ssr.noExternal` setting to the existing hotfix 2 and rebuild `app`.
- Duplicate auto-imports, CSS sourcemap deprecation and chunk-size warnings are independent of this SSR failure.
  They are left unchanged to keep this hotfix limited to the build blocker.
- Validation here: evaluate the old and new configuration in production and development with the Tailwind plugin
  stubbed (all local config helpers run), compare the options, check migration integrity and verify the ZIP.
  These are configuration checks, not a Nuxt build. A full dependency install, production build and runtime test
  remain unverified here because the registry is blocked and Docker is absent. The lockfile is retained.
- Reference: [Vite SSR options](https://vite.dev/config/ssr-options#ssr-noexternal).

## 16.13.1-hotfix-2 — 2026-12-03

- The nodemailer-only exception in hotfix 1 was insufficient: the next resolution failed with the same
  `YN0016` error for `tar@^8.1.0`. Replace that exception with `npmMinimalAgeGate: 0` in `.yarnrc.yml` so
  recent direct and transitive patches can resolve without repeating the failure for each package.
  This disables Yarn's publication-age waiting period for this project. It does not disable the production
  vulnerability audit, its enforcement, package checksums or the existing dependency resolutions.
- Apart from that configuration change, only the release identifiers, the corresponding test expectation
  and this changelog change relative to hotfix 1. Database/storage code and all migrations are unchanged.
- Keep the existing `.env`; use `v16.13.1-hotfix-2` if tagging all three images for this release, then rebuild
  as before. The existing Dockerfile still resolves the outdated lockfile inside the build image.
- Validation here: configuration/manifest parsing, release consistency, unchanged protected files,
  migration checks and ZIP integrity. A complete Yarn install or Docker build could not be run here:
  the npm registry is blocked and Docker is absent. The lockfile has not been regenerated here.

## 16.13.1-hotfix-1 — 2026-12-03

- Fix the reported Yarn `YN0016` build failure: preapprove only `nodemailer` in `.yarnrc.yml` and pin it to
  `10.6.3` in `package.json`, so its publication age does not prevent installing the patch requested by 16.13.1.
  All other packages retain Yarn's age gate; the Dockerfile's production audit and enforcement are unchanged.
- Update the package/app version and the three image tags in `deleteme.current_deployment.env`.
  Keep your existing `.env`; update its image tags if you use versioned images. Rebuild with
  `docker compose --progress=plain build --pull --no-cache` as before.
- The existing lockfile is retained: the Dockerfile already resolves an out-of-date lockfile inside the image.
  This hotfix could not regenerate it or run Yarn/Docker here (the npm registry is blocked and Docker is absent).
  A successful full production build has therefore not been verified here.
- No migrations, container entrypoints, database/storage code or application behaviour are changed.

## 16.13.1 — 2026-12-03

Upgrade **without a migration** (16.13.0 → 16.13.1 changes nothing in the database; from 16.11.2 only 16.12.0's
`016_14_photo_copies_retry` runs). Only the app image changes in behaviour; the three images are built and tagged as
always, with the same `docker-compose*.yml`, `.env` and outside reverse proxy. (Message 54.)

### Dependencies of the production tree
- The audit of 16.13.0 showed `tar` 7.5.23 (19 high advisories) and `cross-spawn` 7.0.6 (1 critical, Windows only),
  both reached through `nuxt`. Both are now forced to fixed versions inside the tree (`resolutions`): `tar` ^8.1.0
  (no dependencies; Nitro's tracer only uses `@mapbox/node-pre-gyp`'s `find`, which never loads `tar`) and
  `cross-spawn` ^7.1.2 (same major line, same dependencies). Neither is inside the image: they are build tools.
- Also moved to fixed versions: `vite` ^8.4.1 (a medium dev-server advisory), `node-forge` ^1.4.4 (a low one),
  `devalue` ^6.0.4, Nitro (`nitropack` ^2.14.0, still within Nuxt 4.6.4's range) and `@vercel/nft` ^1.11.18;
  direct packages to their latest patches: `nodemailer` ^10.6.3, `jose` ^6.2.19, `@vueuse/core`/`@vueuse/nuxt`
  ^15.1.0. Nuxt stays on 4.6.4: 4.7.1 changes the router (vue-router 5), the file watcher and the dev tools and
  needs its own tested release; the advisories are fixed without it.
- The image build applies the policy (scripts/audit-policy.mjs): a package of `dependencies` may have no advisory at
  all, any other package of the production tree only low ones. A broken policy stops the build (the running site is
  untouched); `--build-arg AUDIT_POLICY=warn` builds anyway; without access to the registry's audit the build goes
  on with a warning. The report (`/app/dependency-audit.txt`) and the list of packages inside the image
  (`/app/runtime-packages.txt`) stay in the image.

### Restructuring (clean code and design reviews)
- Backups and restores: the preparation (work folder, limits) is inside the protected part, so a failure there ends
  the job as failed instead of a rejected promise; the restore is split into phases with an explicit journal of
  the files it wrote; failures that the job survives are logged instead of vanishing; the shutdown waits (up to 7 s)
  for the background work already running before the database and the log close.
- Photo editor: undo brings back the whole state (the edit and the crop's shape together); "Reset" also offers to
  go back to a free crop; a photo whose opening was overtaken by a newer one is dropped; the photo being edited is
  followed by its key, so moving or removing photos while it downloads never puts the edit on another photo; the
  crop in pixels never ends past the photo's edge.
- Page data kept per page: each answer is kept under the query that asked for it (Explore's order is part of it) and
  shown only while it is still the latest one, for the same account, on a page still open.
- Writes sent twice: a request key belongs to one operation of one signed-in session (stable when the token is
  renewed); the same key on another route or with another JSON body is refused (409). A new gift, extra gift or
  money entry gets an id derived from its key, so a retry after a lost answer — even one lost after the save — finds
  the saved row instead of creating a second one.
- One EXIF parser for the browser and the server (shared/media/exif-basics); impossible dates are refused.
- Contracts: grouped arguments instead of long positional lists, policies instead of `asAdmin`/`isNewGift`/`withTime`
  flags, reads that no longer write (settings, stored files), one segmented control for the admin's pickers, one
  service worker helper, corrected and relocated comments, shorter tuning names, long mail templates and CSS split
  for reading (the e-mails' HTML is byte for byte the same).
- Tests: retries checked without real waiting, the shared password policy restored after every test, one concept per
  test, and behaviour tests for the new contracts.

## 16.13.0 — 2026-12-02

Upgrade **without a new migration** (16.12.0 → 16.13.0 changes nothing in the database; from 16.11.2 only 16.12.0's
`016_14_photo_copies_retry` runs). The same three images, `docker-compose*.yml`, `.env` and outside reverse proxy:
build, push, pull and up as always. Includes every change of 16.12.0. (Message 53.)

### 16.12.0 checked again, and lighter
- Every container reviewed for the upgrade: the storage's configuration (the website port of 16.12.0 included) is
  written again on every start, so an upgraded storage gets it; the app's health checks never pass through the front
  proxy's host checks; the database's migrations: none new, the released ones unchanged, real upgrades from 16.7.0,
  16.10.1, 16.11.2 and 16.12.0 keep every reservation, gift and unit taken.
- The app's storage check (a tiny file written, read and deleted) runs every **5 minutes** instead of every 30 s, and
  Garage logs a line per request only for problems (`RUST_LOG` set by the storage's entrypoint).

### Photos on screen
- A picture without background (transparent PNG/WebP) shows over a **backdrop of the theme**: the light page color or
  the dark one at 85 % with a strong blur, in every place (lists, details, the enlarged photo, the profile).
- A **ring turns** while a photo loads (in the corner while a sharper size is on its way); the tiny preview fades out
  only once a real size covers it, and each size replaces the smaller one only once it is fully loaded (never a photo
  drawn from the top down).

### The photo editor
- Replaces the crop with sliders: the crop is **dragged by its corners and sides** over the whole photo, free or with a
  shape (1:1, 4:3, 3:4, 16:9, 9:16); zoom with − / + buttons, the wheel or two fingers (no sliders; the profile photo
  zooms with buttons too).
- **Turn a quarter** left or right and **mirror**; the crop follows the photo.
- **Pen** of 8 colors and 5 widths, **eraser** for what was drawn (never the photo), **undo** step by step and
  **Reset** to the photo as it came.
- An edited photo is made in the browser at **8192 px** on its longest side (4096 on devices with 4 GB of memory or
  less), the strokes drawn at that size; the server makes every smaller copy (it now accepts up to 8192 × 8192 px).
  A photo only cropped as it came is prepared as before (up to 4096 px).
- **Edit a photo already uploaded** (✏️ on each photo of a gift, not only the main one): the whole photo is
  downloaded, edited and saved as a new photo of the gift, only while the admin's rule lets that gift's photos change
  (after creating, after somebody took it).

### Offline and maintenance
- Offline or in maintenance **no photo is picked or edited** (gifts, extras, profile: a hint instead of the buttons),
  and gifts are not saved (as before).
- **Maintenance works like offline**: a member who opens any page while it is on gets that page's saved copy (the
  maintenance page opens it when the device has it), there is no *Sign out* while the site is read-only (it would
  delete the saved copies), and the admin keeps working.
- While offline or in maintenance the site checks **every 10 s**, and at once on a reload, a tab shown again or the
  window focused.
- The installed app keeps **every size of every photo, the whole one included** (small sizes of every photo first,
  then the larger ones), so the site works offline even after a reload.

## 16.12.0 — 2026-12-02

Upgrade with **one small migration**, `016_14_photo_copies_retry` (an attempt counter back to 0: nothing is rewritten,
added or dropped), and a **new process inside the app's container** (nginx, the front proxy). The same three images,
the same `docker-compose*.yml`, `.env` and outside reverse proxy: build, push, pull and up as always. One-way: going
back means restoring the database volume. (Message 52.)

### The bottleneck, found
- **No copy of a newer photo was ever saved** (since 16.10.2): the storage's key rules accepted only the 256, 512 and
  1024 px copies, so the 16, 64 and 128 px ones were refused, the background job failed on every photo (decoding the
  whole photo each time, 5 times per photo, and again after 16.11.2's migration) and gave up. Every size of those
  photos (the list's 64, 128 and 256 px too) was answered with **the whole photo** (up to 4096 px), marked "never
  keep" (`no-store`), so every visit downloaded it again, several times per photo, and the installed app's background
  download asked for every size of every photo: megabytes per photo, through the app, competing with everything else
  the server sent (a backup's download included). The previews of 16.11.2 were never made for the same reason.
- **Every file went through the app**: per request it looked up the session and the photo's visibility in the
  database, read the whole file from the storage into memory and sent it; a backup was read in 16 MB pieces.

### What changed
- **Copies fixed**: the 16, 64 and 128 px copies are accepted; `016_14` puts the photos the job gave up on back in its
  queue (20 heavy ones a minute: a few minutes of one core for a family's photos), and with them their previews.
- **A front proxy inside the app's container** (docker/app/nginx.conf, docker/app/front-proxy.sh): nginx answers the
  same port 3000 and the app listens on 127.0.0.1:3001 behind it. Photos, their copies, the shared drawings and the
  system files go **straight from the bundled storage** (Garage's website endpoint, port 3902, internal) to the
  browser, without the app; whatever the storage does not have (a copy not made yet, a lost photo, an address of
  before, a bucket that is not open) is answered by the app as before. Every other request reaches the app
  unchanged (bodies and answers streamed, any size, no time limit of its own; X-Ln-Peer tells it who connected, so
  trusted proxies, client addresses and the container's own checks work as before). It is checked before use
  (`nginx -t`, then a request through it once the app is up) and **whenever it cannot be trusted the app answers port
  3000 itself, as until 16.11.2**; `FRONT_PROXY=off` in `.env` turns it off.
- **Public photo addresses**: `<file entry>/<bucket>/<owner account id>/<image>.webp`, the file's own place in the
  storage, **without token**: anyone who has the address may download it ("ya no se necesita seguridad"). Addresses
  of before (public id + `?t=`) keep working (the app answers them; the token is no longer checked). Photos are kept
  by browsers and caches for a year (`public, immutable`); the installed app asks for them without credentials.
- **Backups' downloads**: the app still checks that the admin asks (the archive holds the whole site, its keys
  included), then hands the download to the proxy (X-Accel-Redirect with a one-minute signature that never leaves the
  container) and the proxy streams it from the storage in one read; if the storage cannot give it, the app streams it
  itself.
- **Storage image**: Garage's website endpoint on (port 3902, never published); the system files' bucket is opened on
  it at start and the app opens the profiles and gifts buckets (S3 PutBucketWebsite). The app bucket (e-mail and log
  copies) and the backups' bucket never are.
- Files served by the proxy say `X-Robots-Tag: noindex, nofollow, noimageindex, noai, noimageai` and
  `X-Ln-Source: storage`; crawlers are no longer refused on files (they are public).
- `IMAGE_URL_SIGNING` is no longer used (still accepted). The app image adds nginx (about 2 MB).

### Database
- `016_14_photo_copies_retry`: `UPDATE images SET variants_attempts = 0 WHERE variants_done_at IS NULL` (the photos
  whose copies are not done are tried again).

## 16.11.2 — 2026-12-02

Patch with **one small migration**, `016_13_photo_previews` (a new optional column: nothing is rewritten or dropped).
16.11.0 → 16.11.2 includes all of 16.11.1; also from any older version (the migrations pile up as usual). (Message 51.)

### Photos: something at once, then sharper, never painted from the top down
- **A tiny preview of every gift photo travels inside the page** (a 20 px WebP, about 100–300 bytes, written as the
  photo's address fragment `#lp=…`, which browsers never send to any server): the photo's softened outline is drawn
  the moment the page is, with no download at all, on the server's HTML too, online or offline (the PWA keeps it with
  the page's data). Lists, cards, a gift's details and the zoom.
- **No size is ever seen half-downloaded**: every size (the smallest too) stays invisible until it is complete, then
  fades in over the one below. Before, the first size was shown while it downloaded, and a slow or failed one let a
  larger one through that painted slowly from the top down (what was seen in the small view).
- **A size that fails is asked for once more** (1.2 s later) before it is skipped; one the server drew before the page
  came alive is checked correctly (loaded or failed).
- **Why photos were slow** (not a Nuxt error): the per-address limits (1 500 photo requests and 600 API calls every
  5 minutes) were spent by the PWA's background download of every size of every photo and by the server's own calls
  while it drew pages (counted against the visitor's address; a family behind one router shares it). Then photos
  were refused (429) and only the largest sizes got through. Now the server's own calls are not counted, the limits
  fit a family (30 000 photo requests, 3 000 API calls, 6 000 site files every 5 minutes) and the background
  download pauses between photos and stops its round when the server is busy (429 or 5xx), so photos on screen go
  first.
- **Previews for existing photos** are made by the background job from each photo's 64 px copy (light: a few hundred
  bytes read per photo, up to 200 photos a minute); new photos get theirs when their copies are made. The server keeps
  them in memory (a few hundred kB for thousands of photos) and loads them at start and after a restore.

### Database
- `016_13_photo_previews`: `images.preview` (text, NULL allowed, checked: base64url, 8–2 000 characters) and the gift
  and extra photos are put back in the background job's queue so they get a preview (their copies are kept).

## 16.11.1 — 2026-12-02

Patch with **one small migration**, `016_12_optional_parts` (it only widens one rule: a part of a combined gift may
ask for 0 at least). 16.11.0 → 16.11.1; also from any older version (the migrations pile up as usual). (Messages 49
and 50.)

### Sessions: never ended by mistake
- **An upgrade no longer signs everybody out**: a session (and an e-mailed link) of any earlier deployment of the
  same database stays valid; a token of another database (a new installation) still does not. Before, every new
  deployment revoked every session.
- **A reload during a restart** (or an upgrade) no longer deletes the session cookie: pages wait for the server to
  finish starting, as the API does, and never judge a cookie before.
- **During a backup or a restore** the session check answers "maintenance" instead of "no session" (pages kept
  their signed-in state from it).
- **In the browser** a session ends only when the server says so: a 401 is checked once more before anything is
  forgotten, and offline, in maintenance, rate-limited or with the server failing the session is kept. The session
  check is never answered from a saved copy (an old "no session" copy signed pages out offline).
- **Without "Keep me signed in"**: a reload answers at once (also from a saved copy or in maintenance: a keep-alive
  that reaches the server in maintenance too), a page offline does not announce its closing, it answers again when
  the connection is back, the grace after a page closes is 3 minutes (was 1) and pages left alone end with the
  session itself (12 h; it was 30 minutes, which signed out phones that froze the page or went offline). A new
  deployment no longer wipes the tab's mark (which made a reload look like a restored tab and signed out).
- **Each device its own session**: signing out on one never touches the others (as before); the other tabs of the
  same browser follow at once; a page that becomes visible, or comes back online, checks its session (so one
  closed from another device is noticed). The profile keeps **"Sign out the others"** and adds **"Sign out on every
  device"** (this one included, after a confirmation).

### The tree animation shows once
- The splash tree appears on the **first page of a visit only**; it plays once and, while the page is still
  loading, **holds its last full frame** (just before it twists away) instead of looping. Reloads and later full
  loads only fade the veil, with no tree. A new deployment does not make it show again.

### Photos load little by little
- The photos on screen come first: the device keeps the copies of every photo in the background **up to 1024 px**
  (no longer the whole photo, megabytes each: it is downloaded when zoomed), starting a few seconds after the page
  is ready, two at a time; and a new deployment **no longer deletes the photos** kept on the device (they were all
  downloaded again after every upgrade, the large sizes too). Every view still climbs from 64 px (16.11.0).

### Combined gifts: optional parts
- A part may be **optional** ("maybe D, if someone wants to give it"): (A or B) + C + (maybe D or maybe E) + (F or G).
  In «Ordenar o quitar partes» each part has **"Optional part (maybe)"**; an optional choice has only a maximum.
  Adding an element, «¿Cómo va en el regalo combinado?» offers **"Optional, maybe (a part of its own)"**. Whoever
  gives ticks it or leaves it out (checkboxes); the price goes from the cheapest choice without the optional parts
  up to the dearest with them. A combined gift keeps at least one part that always goes. Database: `pick_min` may
  be 0 (`016_12_optional_parts`); the checks when a set is given already accepted it.
- **Options and combined gifts show each one with its photo, name and creation date and time** (the group's window,
  the combined gift's window and its editor, the ones taken out too), so two with the same name can be told apart;
  the editor's minimum, maximum and units have their label on screen (Message 49).

### What I ask for, as a range
- The summary's «Cosas que quiero» and the home page's «Pediste» count a group once and estimate **a range**: a
  group of options, its units of the cheapest option up to the dearest; a combined gift, from its cheapest choice
  to its dearest; money and gift cards, from their minimum to their maximum (it was the sum of every option). Each
  group's heading in the summary shows its own range.

### Search engines and AI crawlers, each optional
- *Administración → Infraestructura → Identidad*: besides "Let search engines index it", **"Let AI crawlers read the
  public pages"** (only with indexing; off by default, also for settings saved before). Off: robots.txt turns the AI
  crawlers away by name, ai.txt and llms.txt say no, pages carry `noai, noimageai` (header and meta) and, with
  "block bots", AI crawlers get the empty page. A private site stays closed to everyone, as before.

## 16.11.0 — 2026-12-02

Minor release **without any migration**: the database, the storage, `.env` and Compose stay as they are (16.10.2 or
16.10.3 → 16.11.0 only swaps the images; from 16.10.1, 16.10.0 or 16.9.0 the first start still applies
`016_11_photo_sizes`, the migration of 16.10.2). (Message 48.)

### Modals
- A **mouse click just outside a modal no longer closes it**: an invisible margin around it (12 % of the window's
  shorter side, between 64 and 160 px) where a click does nothing; beyond it, a click closes it as before. The press
  must begin and end out there (selecting text and letting go outside never closes). A **tap** with a finger outside
  still closes it (no margin on touch screens); the ✕ and Esc always close it (`app/utils/modal-dismiss.ts`).
- Closing is **animated**: the modal and the blurred, translucent layer behind it fade together to nothing in 220 ms
  (instant with animations off or reduced). What fades is a still copy of the modal as it was
  (`app/utils/modal-snapshot.ts`: typed values, ticked boxes, scroll), so the page may forget the modal's data at once.

### Photos
- A photo **always climbs from its smallest copy** (64 px) up to the view's size — lists 256, a gift's details 1024,
  the zoom 4096 — one size over the other, however quickly they arrive; a large size is never the first thing drawn
  (the zoom used to try 4096 px straight away and stayed empty while it decoded). A size that cannot be loaded is
  skipped and the climb goes on with the next one.

### Icons for a signed-in admin
- While an admin is signed in, the **favicon, the touch icons and the installable app's icons** (the manifest, while
  it is not installed yet) carry a small **gold gear** in the bottom-right corner (inside the safe zone of the
  maskable icon). Generated from the usual icons by `scripts/generate-admin-icons.mjs` (run by
  `yarn icons`); `/manifest.webmanifest?variant=admin` serves the admin's icons. Members see the usual ones.

### Summary
- The top only shows the animation and **"Resumen"** (no "Mi lista de regalos" title, greeting or lead).
- **Budget** and spending stay as they were.
- **"Por regalar"** (replaces "Regalos solicitados que planeo regalar"): what the member is going to give, **the most
  wanted first** (the owner's stars), with **photo**, stars, for whom, its stage, **how many** (units, or whole
  combined gifts) and their part (of the total, when shared).
- **"Cosas que quiero"**: the wishes of a **group of options** or a **combined gift** are shown **together** under
  the group's heading (its name, *Opciones* or *Regalo combinado*, and what is asked: one of them, N in total, or
  given whole), in the group's own order; groups and single wishes go **the most wanted first**.
- **Extra gifts** stay as they were (details and recipient).

## 16.10.3 — 2026-12-02

Patch **without any migration**: the database, the storage, `.env` and Compose stay as they are (16.10.2 → 16.10.3
only swaps the images; from 16.10.1, 16.10.0 or 16.9.0 the first start still applies `016_11_photo_sizes`, the
migration of 16.10.2). (Message 47.)

### A gift is never created twice
- Adding the second choice of a combined gift created the element twice. The cause: a write whose answer is lost on
  the way (a slow upload with its photo that times out, a connection cut after the server got it) was sent again to
  the next API address, and the server created it again. Now every write from the browser carries **one key** for
  every address it tries (`x-ln-request-key`), and the server answers a repeated request with **the first answer**
  instead of doing it again: gifts, photos, extra gifts, reservations, combined gifts given, split invitations,
  finance entries, member mails, categories, accounts and invitations (`server/core/http/request-replay.ts`; answers
  kept 15 minutes, per session, in memory; a write that failed is tried for real the next time).
- The gift form sends once from the first click (a double click or Enter + click never sends two) and, when a save
  failed and is tried again with the same fields and photo, it keeps the same key: if the first one did arrive, the
  gift is not created again.

### Combined gifts: take out and reorder
- While nobody gives it, the owner can **take out** an element (a trash button next to "Edit" on every element, asked
  first) or, in **Arrange or remove parts**, single elements and **whole parts**: listed apart ("Deleted when saved",
  with "Put back") and deleted when saved, with their photos; taking out every element deletes the combined gift.
  The choices a part had left are never asked for more than remain. While somebody gives it, the server refuses it
  (names and order may still change).
- In the same editor, the **choices of a part are reordered** with arrows (the order whoever gives sees), and so are
  the elements sharing one choice.

## 16.10.2 — 2026-12-02

Upgrade with **one small migration**, `016_11_photo_sizes`: the list of copy sizes a photo may have accepts 128 px,
and gift photos without their new 64 and 128 px copies go back to the background job (which now makes only the copies
a photo lacks). Nothing is deleted or rewritten: no table, column, row, id or file; the photos' own copies stay. `.env`
and Compose do not change. Tested on real PostgreSQL by the non-superuser owner, as the app does it: 16.10.1 (photos
with and without copies, one given up after five tries, profile photos) → only `016_11`, every other row identical,
gift photos marked for their new copies, profile photos untouched, same schema as a new installation; 16.9.0 → only
`016_11`; 16.7.0 → `016_09` + `016_10` + `016_11` in one transaction. (Message 46.)

### Photos that sharpen without blinking
- A photo no longer flickers while it changes size. Its sizes are **stacked**: the smallest one shows first; the next
  one is put on top, invisible, and starts loading only when the one below has finished; once loaded **and decoded**
  it fades in quickly (180 ms; instant with animations off) and only when it is fully visible is the layer below
  removed. Then the next size (`components/ui/PhotoLayers.vue`, `composables/photo-layers.ts`).
- Lists climb **64 → 128 → 256**; a gift's details up to **1024**; the zoom **64 → 128 → 256 → 512 → 1024 → 4096**
  (the whole photo). A size this page already showed, or that the installed app keeps on the device, does not wait
  its turn: the view starts from it or puts it on top at once (the zoom usually starts from the details' 1024 px).
- Profile photos (16 → 64 → 256) use the same layers. The server's HTML still has the smallest size (no hydration
  differences).
- New copies of **64 and 128 px** for every gift photo (a few KB each), made at upload and, for older photos, in the
  background (a few every minute). Until a copy exists, the **next larger copy** answers for it (not the whole photo),
  never kept as that size. The installed app keeps the new sizes for offline use too.

### The smallest photo accepted: a slider (Settings → Photos)
- A new settings group, **Photos**, with a slider from **32 × 32 to 8192 × 8192 px** (17 steps: powers of two and the
  halfway sizes), **256 by default** — what was fixed before, so nothing changes until the admin moves it. Both sides
  must reach it; the picker says so as soon as a smaller photo is chosen, and its hint shows the current minimum.
- Photos are still kept fitting **4096 px**: a larger one is sent at a size that still meets the minimum and **the
  server scales it down** to 4096 (a minimum above 4096 accepts larger photos: up to 2× the minimum's area is read).
  The browser lowers the quality, not the size, when a photo may not get smaller and is still too heavy, and says
  plainly when a phone cannot prepare such a large photo (iPhone canvases stop at 4096 × 4096).
- Applies to gift photos and extra gifts' photos; profile photos are unchanged.

## 16.10.1 — 2026-12-01

Patch **without any migration and without server changes**: only the admin's settings page and its texts. The database,
the storage, `.env` and Compose stay exactly as they are (16.10.0 → 16.10.1 only swaps the images; 16.9.0 too; 16.8.0
still gets `016_10`, 16.7.0 `016_09` and `016_10`). New installations get the same schema as 16.9.0. (Message 45.)

### Settings in small groups
- The one long settings form is now **ten small groups** chosen from a row of tabs with icons: *General* (date of the
  exchange, announcement, language, time zone), *Accounts* (sign-up, e-mail code, session length, fields asked),
  *Privacy* (what owners learn, revealing givers, the claimed section, releasing), *Fields* (when asking for a gift),
  *Editing* (what may change after saving), *Amounts* (quantities, highest amounts, gift-card art), *Notices and app*
  (push, install invitations), *Reminders*, *Maintenance* and *Connection*. Each group is one card with a title and a
  one-line explanation.
- Changes in every group stay while switching and are **saved together** from a bar that stays at the bottom of the
  screen: it says whether something is waiting to be saved, offers *Discard changes* and *Save changes* (only what
  changed is sent, as before). A gold dot marks a tab with unsaved changes; a red number, one with errors, and a refused
  save opens the first group with something to fix. Leaving the page with unsaved changes asks first. The reminders
  keep their own form and button.
- The open group is kept in the address (`?section=privacy`…), so a reload or a shared link opens the same group, and
  the server renders it (no hydration differences: every group is rendered, only the open one shows).
- On phones the tabs scroll sideways with the open one centred, and the save bar fits in one row.

### No more broken words
- The field modes (*Hidden / Optional / Recommended / Required*) and the editing rules (*Always / Unreserved / Never*)
  no longer break inside a word ("Ocu-lto", "Reco-mendado"): one kind of gift at a time behind small tabs (*A gift /
  Money / Gift card*) instead of three narrow columns, each field on one row with its choices beside it on wide screens
  and underneath on phones (four in a row, two by two only on the narrowest ones).
- The explanation of the field modes now also tells what *Recommended* does, and the gift-card art hint names the
  group where the gift-card link is turned on.

## 16.10.0 — 2026-12-01

Upgrade **without any migration**: the database, the storage, `.env` and Compose stay exactly as they are (16.9.0 →
16.10.0 only swaps the images; 16.7.0 still gets `016_09` and `016_10`, 16.8.0 gets `016_10`). New installations get
the same schema as 16.9.0. Tested on real PostgreSQL: a 16.9.0 database (with a combined gift given twice, a group of
options and reservations) has nothing pending and keeps the schema and every row; 16.7.0 → 16.10.0 as in 16.9.0.
(Message 44.)

### The summary ("Resumen")
- A new member page **between Home and Explore**: `/summary`, under the member's own prefix like the other own pages
  (`/me/<username>/summary` with the default template). One simple page with everything: the **budget** in large type
  (*Edit budget* opens the usual initial-budget dialog), **total spent** and **what is left**; **things I would like**
  ("no guarantee I will get them") as a table — photo, name, size/model and notes, where, link, price, edit and
  delete; the **requested gifts I plan to give** — who wants it, what (a combined gift as one row with its elements),
  how far its purchase got and the member's part (and of how much when it is shared), with *Choose a gift* (Explore)
  and stop giving; and the **extra gifts** — photo, for whom, what, notes, where, link, price, edit and delete.
- Every button uses the site's own dialogs and confirmations (gift form with the admin's editing rules, gift and
  combined-gift details, release, extra-gift dialog, budget dialog); nothing new on the server.
- **Its own animation on top**: a Christmas clipboard that fills itself in (a sheet unrolls, the gold clip drops, three
  rows write themselves and get their ticks) and a star that keeps twinkling, on a glowing tile that floats, with a gold
  light running along the top edge (`lottie-summary.json`, generated by `scripts/lottie/summary-animation.mjs`). A new
  navigation icon, a small table that writes its rows again when tapped (`lottie-icon-table.json`). Motion settings
  apply as everywhere (still frames when motion is off or reduced).
- On phones each row becomes a small card (photo, name, details and price underneath, actions on the right): no
  horizontal scrolling. Rendered on the server like the other pages, saved for offline use (warm-up list) and private
  to search engines.
- Owners never learn from it whether somebody gives them something (their own list as their list page shows it).

### Home
- **"Your season at a glance"**: how many gifts you asked for (and their estimated total), how many you will give and
  to how many people, what is still to buy (reservations not bought yet and extra-gift ideas) and what is left of the
  budget, with **See the summary table**; *Summary table* also among the quick buttons at the top.
- The phone's bottom bar keeps four sections and "More": with the summary in second place, Reservations moves into
  "More", so the budget dot now shows on "More" too.

## 16.9.0 — 2026-12-01

Upgrade with **one new migration**, `016_10_combined_gifts` (one transaction with any other pending one): 16.8.0 →
16.9.0 adds only it; **16.7.0 adds `016_09_gift_sets` and `016_10_combined_gifts`**; 16.4.1 adds `016_06` …
`016_10`; 16.1.1 still jumps straight here. New installations get it at once (`current.sql`). Additive except where
the request asks for it (one phone per account, below): new tables `gift_part_alternatives`, `member_mails`,
`account_invitations`; nullable columns `gifts.alternative_id` and `gifts.recommendations_seen_at`; `users.expectations_pending`
(default `false`: existing accounts are never asked); replaced functions and triggers. Every 16.8.0 set element
becomes its own alternative of one unit (its own id, its "last changed" untouched); no id, reservation or stored
file changes. Nothing changes in Compose or `.env`. (Message 43.)

Tested on real PostgreSQL with a **16.7.0 database made by its non-superuser owner** (the 16.7.0 schema, its
scenario, a group of options with two givers, a gift with units partly reserved, three accounts sharing a phone and
two more sharing another) and with a **16.8.0 one** (plus a set given twice): the same schema as a new 16.9.0
installation (`pg_dump --schema-only` identical), the same `schema_migrations` checksums, reservations and gifts
identical row by row, the units taken of every group identical, and afterwards the guards still refuse what they
should (a fourth set of three, half a set released, units changed while given, a full group of options, a repeated
phone).

### Combined gifts ("regalo combinado", the sets of 16.8.0) with units
- A part chooses between **alternatives**, each with its **own units per combined gift** (1–20): one element ("5 × A")
  or several sharing them ("3 in total among B and C", any mix). The request's example works as written:
  *(5 × A or 3 among B and C) + D + E + (1 × H or 1 × F)*.
- **Marker**: "Combined gift" with an icon on the card in every list, and a box in the details explaining what is
  always included, what is chosen and the total; prices are added up (a range when choices cost differently;
  units included).
- **Giving**: the window shows each part with its alternatives; an alternative of several elements gets steppers to
  share its units ("2 left to share"); the price of what was chosen and the total appear live; the database checks
  each chosen alternative holds its units times the same number of sets.
- **The giver's list** (*Reservations*): the elements of one combined gift are **one group** (in the owner's order)
  with each element's units, the price of what was chosen, a progress line per state ("bought 2 of 4", "all
  bought") and **one status for all** the elements; each element keeps its own status and split.
- **The owner's editor** ("Arrange parts"): alternatives inside each part, units per alternative, elements moved
  between alternatives (shared units) or to an alternative of their own; with a giver, only names and order change.
- **Photos of a combined gift** are shown like the options of a group (same size, with the stars / second-hand badges).
- In the gift form, "one more option of a part" adds the gift as a new alternative of one unit (its units are set in
  the editor).

### Admin e-mails to members
- *Administration → Messages*: one or several members, a subject and a text (paragraphs; plain text, escaped).
- **At most 5 per person in a moving window of 2 days counted in blocks of 6 hours** (UTC 00/06/12/18): each member has
  their own count, so one who reached 5 is skipped (with when the next one frees up) while the others get it and their
  count goes up by one. A delivery that fails does not count. Concurrent sends to one person are serialised (advisory
  lock per member). Each send is in the activity log (`admin_mail_sent`, with how many were sent, skipped, without
  e-mail and failed).

### Reminder e-mails
- Each reminder stage (Administration → Settings → Reminders) gains an **"e-mail"** notice, **off by default**: when
  ticked, members short of the stage's minimum get **at most one e-mail a day** (the site's day), always worded as a
  suggestion ("you may get none of your list, all of it or more; a few different ideas help"). A member's own "most
  gift options" in the profile cancels it like the other notices; a hidden minimum stays hidden.

### Fields: "recommended"
- Every gift field may now be **hidden | optional | recommended | required**. A recommended field left empty brings,
  **once per gift**, one window listing every recommended field missing (a photo counts as the main photo, only one)
  and why filling it helps whoever gives; *Keep it so* saves it and records `gift_recommendations_skipped` in the
  activity log, *Go back and complete* returns to the form.

### Notifications
- The **bell** is much more visible when something is new: bigger, a golden glow, a swing every few seconds and a
  pulsing count (motion only when the person allows it).
- **Push notifications on by default**: the site setting now counts as on unless the admin saved it off; members are
  subscribed by themselves on every device and installed app (an earlier permission is renewed silently; browsers that
  require a tap get a small card, which can be put off for a day).

### Accounts
- **One phone per account**: the migration keeps a phone shared by several accounts on the one created first, clears
  it on the others and records each in the activity log (`phone_duplicate_cleared`, with who kept it); from then on a
  partial unique index refuses a repeated phone, and sign-up, the admin's "create account" and profile changes check
  it first ("this phone already belongs to another account").
- **Invitations**: the admin allows a member to invite **one** person (*Accounts → member → Invitation*: allow,
  revoke). The member writes the address once (*Settings* and the home page); the e-mail carries a link valid **14
  days, single use**, whose token travels after `#` (never sent to a server log), is removed from the address bar and
  sent in a POST body; only its hash is stored. The person creates an account that is **active at once**, even with
  sign-up closed or on request. Granted, revoked, sent and accepted are in the activity log.
- **After signing up**: a notice to accept once — nothing on a list is guaranteed, the site is only a guide.
- **Asking for a gift**: the "no guarantee" check is now a bold highlighted box ("this is only a guide to what I'd
  like, not a promise").
- **Photos**: the photo box says what to do — a visible *Choose a photo* button, the other ways (drag, paste), "drop
  it here" while dragging and *Change photo* once one is there.

### Portable backups (machine move)
- Every backup now carries `keys/keys.json` (checked by its SHA-256 in the manifest): `JWT_SECRET`, `PASSWORD_PEPPER`,
  `SETTINGS_KEY`, the web-push key pair and, for reference only, `POSTGRES_PASSWORD` and the storage keys. **A backup is
  now as secret as `.env`.**
- Restoring on another machine adopts them after the restore is verified: written to the `keys` volume when `.env` does
  not fix them; when `.env` fixes different ones, the data is made to fit instead (mail secrets sealed again with this
  `SETTINGS_KEY`; passwords still accepted with the restored pepper and hashed again at the next sign-in). The
  containers keep their own database and storage keys. Everybody signs in again — the admin with the credentials of
  the installation the backup came from. Going back after a failed restore undoes it.

### Budget
- Unchanged and already in place since 16.6.0: one initial budget in *Finances*; incomes raise and expenses lower what
  is left, together with the Christmas spend.

## 16.8.0 — 2026-12-01

Upgrade with **one new migration**, `016_09_gift_sets` (additive, one transaction: a column on `gift_groups` with
default `'options'`, one new table `gift_group_parts`, a nullable column on `gifts`, new functions and triggers):
16.7.0 → 16.8.0 adds only it; 16.4.1 adds `016_06` … `016_09`; 16.1.1 still jumps straight here. New installations
get it at once (the complete schema now has the columns in its tables). Every existing group stays a group of
options; no id, row or stored file changes. Nothing changes in Compose or `.env`. (Message 42.)

### Sets ("conjuntos")
- **A gift of several elements given together**: a mechanical pencil + leads + an eraser (each alone helps little,
  together they do). Every element is an ordinary item with its own photo, price, links and notes.
- Elements are arranged in **parts**: a part with one element is **always included**; a part with several is a
  **choice** ("pencil A or B") where whoever gives picks **between a minimum (at least 1) and a maximum** the owner
  sets (up to 20). Example: *Pencil (A or B) + C + D + (E or F)*: at least one of A/B, at least one of E/F, C and D
  always.
- **Creating**: in the gift form, "How is it asked?" now offers *single gift*, *one option among several* and **part of
  a set** (new set, or an existing one: its own part = always included, or one more option of a part = a choice). On
  the set's card the owner **orders the parts**, renames them, moves elements between parts, sets each choice's
  minimum and maximum.
- **Changing a group**: a group of options becomes a set (**"Turn into a set"**, each option starting as its own
  always-included part) and a set becomes a group of options again, while nobody gives it.
- **Giving**: one giver gives the **whole set** ("Give the set"): the window shows the included elements and lets
  them pick within each choice (a choice of one works like a radio button; "Give the set" is enabled and the total
  price shown once every choice has enough). A set with quantity > 1 is given in whole sets. Each element they give
  can still be **split** with others, like any reserved gift. Releasing an element releases the whole set; elements
  are never taken one by one.
- **The database enforces it** (not only the app): a set is checked whole when the transaction commits (every element
  for the same number of sets, each part within its minimum and maximum, never more sets than asked); a set somebody
  gives keeps its composition (no element joins, leaves or changes part; picks and kind stay; names and order of the
  parts may change); units of groups and sets are counted by one function (`gift_group_taken`) everywhere (lists,
  limits, season rollover).
- **Blocking and unblocking**: a blocked giver's set is released whole; on unblock it comes back **whole or not at
  all** (if the set changed or someone took it meanwhile it is simply not restored, and the unblocking never fails).

### Fixes
- Every data-entry label of the backups schedule says it is required, and the admin's gift search is marked as a
  filter (`yarn lint` → `check-field-marks` passes again).

## 16.7.0 — 2026-11-30

Upgrade with **one new migration**, `016_08_backups` (additive: one new table, one transaction): 16.6.1 → 16.7.0 adds
only it; 16.4.1 (production) adds `016_06`, `016_07` and `016_08`; 16.1.1 still jumps straight here. New
installations get it at once. The app image now carries `pg_dump`/`psql` 17 (`postgresql17-client`); nothing else
changes in Compose or `.env` (every new variable has a default). No id, row or stored file changes. (Message 41.)

### Backups
- **Admin → Backups** (new tab): **back up now** at any time (whether automatic backups are on or not), **automatic
  backups** (off by default; daily, weekly or monthly at a time of the site's time zone, by default daily at 04:20),
  a **backup from the admin's computer**, and the **list of every backup with its version**: download, restore, delete.
- A backup is **one ZIP** (deflate level 9) named `<database>_v<version>_<UTC time to the second>.zip`, saved in its own
  bucket **`bak`** (`STORAGE_BUCKET_BACKUPS`; created on the first backup, never copied into a backup): `manifest.json`
  (version, migrations with checksums, rows per table, files per bucket, SHA-256 of the dump),
  `database/backup_completo_<time>.sql` (`pg_dump`, the whole app schema) and `storage/<bucket>/<key>` (every file of
  the four buckets). The table `backups` lists them with where they live; the bucket stays the reference ("Check the
  bucket" lists archives put there by hand and forgets vanished ones).
- **While copying, the site is in maintenance** (the blue bar counts down) **for 5 minutes at most**
  (`BACKUP_FREEZE_MAX_SECONDS`) or until the copy ends, whichever comes first: every request that would touch the
  database answers "maintenance" without starting a transaction, the background work is held, the database is frozen
  (SHARE locks on every table in one REPEATABLE READ transaction whose snapshot `pg_dump` uses: the rows counted are
  exactly the rows copied) and the files copied. Then the database is unfrozen and the site opens; the ZIP is written,
  read back entirely (every CRC), hashed, uploaded and its size read back.
- **Nothing can leave the site closed**: the gate carries its own end and opens by itself at the limit, whatever the
  job does; locks are only waited for 20 s; the server ends the frozen transaction by itself if this process hangs
  (`idle_in_transaction_session_timeout`); a restart or a lost connection releases everything; the admin's browser
  is not needed (the job runs on the server). A backup that fails or reaches the limit simply is not saved.
- **One progress bar** for the whole job (each step weighed by its expected duration, re-weighed as sizes become
  known, never going back) and the **job's log**, live, on every admin page while the admin is signed in; both keep
  working while the site is closed (answered from memory; the admin's session is recognised without the database).
  During a restore the admin cannot sign in again if they sign out.
- **Restore** (three questions: confirm, keep the current state as a backup?, last warning): only a backup of **this
  very version with these exact migrations** (manifest AND the dump itself are checked, never just the name; the
  button stays disabled for the others). Before anything changes: the archive is read entirely (CRC of every entry,
  dump SHA-256, only files the app can have, counts per bucket). Then: site closed (30 min at most,
  `BACKUP_RESTORE_MAX_SECONDS`), a **temporary backup** of the current state (kept in the list when asked), files that
  differ written, and the database replaced in **one psql transaction** that loads the dump into a new `public`
  schema, checks it (migrations, rows of every table, an active admin), carries over the list of backups, the schedule
  and the admin's session, and only then drops the old schema. Any failure rolls the transaction back and puts the
  files back from the temporary backup; a failure found after the commit loads the temporary backup back. The site
  always opens again. The dump runs inside psql's restricted mode and any psql command outside the data is refused.
- Uploads go straight to disk (at most `BACKUP_UPLOAD_MAX_MB`, 4096 by default) and are listed even when they belong
  to another version (download only).

### Maintenance
- The end of a maintenance is chosen with a **slider in steps of 10 minutes, up to 2 days** (or no automatic end), next
  to the exact time. A new end is limited to 2 days; an end saved before keeps working until it comes.
- The **blue bar counts down** the time left (and says "Backup running" / "Restore running" when it is a backup or a
  restore that closed the site).

### Lost photos
- A photo whose file is missing from its bucket shows a **"lost photo" picture** (`gift-missing.svg`,
  `avatar-missing.svg`: the silhouette of a gift or a person in a dashed frame, with a broken picture) instead of a
  broken image. The server checks the buckets against the database at start-up, after a restore and every 6 hours,
  and also when a photo is asked for and not found; the pages then get the picture's address directly.

### Reserved names
- New names (gifts, groups, extra gifts, people, usernames) may not be the buckets' names (`assets`, `profiles`, `gifts`,
  `app`, `bak` or the names this installation gave them) nor "backup"/"respaldo". Names already saved stay.

## 16.6.1 — 2026-11-30

Upgrade with **one new migration**, `016_07_option_order` (additive, one transaction): 16.6.0 → 16.6.1 adds only it;
16.4.1 (production) adds `016_06` and `016_07`; 16.1.1 still jumps straight here. New installations get it at once.
No id, row or stored file changes. (Message 40.)

- **The owner orders the options of a group**: ↑ / ↓ next to each option in the group's window. Whoever gives sees
  the options in that same order (the group's window, its card's mosaic, every list). `gifts.option_position` keeps
  each option's place: the options already saved get the order they were added in (what everybody saw until now); a
  trigger puts a new option last and clears the place of a gift leaving its group. `PUT /gift-groups/:id/order`
  (owner only; options it leaves out keep their turn after the others).

## 16.6.0 — 2026-11-30

Upgrades 16.4.1 (production) and 16.5.0 with **one new migration**, `016_06_initial_budget`, in one transaction;
16.1.1 still jumps straight here (016_02 … 016_06). A new installation gets the 16.6 schema at once. No id, gift,
reservation, photo or stored file changes. Guides: `deleteme.current_deployment.upgrade.md` (16.4.1 → 16.6.0),
`deleteme.upgrade.md` (any 16.x), `deleteme.deploy.md`, `deleteme.current_deployment.env`. (Message 39.)

### One budget
- The Christmas budget (profile) and the opening balance (finances) become **one value, the initial budget**, kept in
  the finances: `016_06` adds `user_settings.initial_budget`; a person with a budget keeps the budget (their opening
  balance is set aside), one with only an opening balance keeps that, one with neither has none yet. The two old
  values are then cleared (their columns stay, unused). The account view reads the new column (appended).
- Incomes add to it and the expenses recorded take from it (shipping, unexpected costs…, with the optional
  description); the Christmas spend comes out of it. The budget card (home, reservations), the navigation marker and
  the finances all use that one number; "Edit" changes the initial budget. It left the profile and the admin's member
  editor.
- Asked at sign-up (a new step before the address), **optional by default**; Admin → Settings → account fields can make
  it required or optional at any time. Accounts without one stay without one until the person writes it; it can
  always be changed (and removed only while not required).
- The finances chart shows **days** instead of months (the 31 most recent days with entries; labels thinned out when
  many).

### Every gift, for the admin
- **Admin → Gifts**: every gift asked for and every extra gift, newest first, with search and filters: small photo,
  name, price, stars, second hand, group, state (free, reserved, bought, wrapped, under the tree, contributions,
  extra gift idea…), received or withdrawn. **Who gives it to whom** is hidden behind an eye button until tapped.
- Tapping a gift asked for opens it **as a giver sees it** or **as its owner sees it**. As its owner, "Edit" opens the
  gift form in admin mode: **any field**, whatever the members' edit rules (the protections of givers stay: an option
  somebody chose keeps its group; units and promised amounts are respected). The owner is not told; whoever gives it
  gets the usual "the gift changed" notice (never saying who changed it); the audit log records `gift_admin_updated`
  (and the app log "gift edited by the admin"). Photos added by the admin are stored as the owner's.
- The admin may see every gift and extra-gift photo in use (for this list and its previews).

### Reserved names
- New gift names, groups, extra gifts (name and recipient), given names, family names, nicknames and usernames may not
  pass for the staff ("admin", "soporte", "root"…) or for the **admin's username**, compared without case, spaces,
  dots, dashes or underscores ("Santo Admin", "santo.admin" = "santoadmin"). Names already saved stay.

### Gift photos
- The small copies of a gift's photos now sit **below** the photo in one row of 7 on every screen (on desktop they
  were in a narrow side column that squeezed them behind scroll bars).

## 16.5.0 — 2026-11-30

Minor release, an upgrade: **no database change** (the new rules are one row of `settings`, `gift_edit_rules`,
written only when the admin saves them; until then the defaults are exactly the rule of 16.1–16.4). 16.1.1 still jumps
straight here with the same four migrations of 16.2–16.4; from 16.4.x only the images change. Guides updated:
`deleteme.current_deployment.upgrade.md` (16.1.1 → 16.5.0), `deleteme.upgrade.md` (any 16.x → 16.5.0),
`deleteme.deploy.md` and `deleteme.current_deployment.env`. (Message 38.)

### What may change once a gift is saved (Admin → Settings)
- **"What may change after saving"**: for every field of each kind (gift, money, gift card) the admin chooses
  **Always** (also after somebody reserved it — whoever reserved it gets one notice), **Unreserved** (only while nobody
  reserved it) or **Never** (fixed once saved, chosen when it is created). Gift: name, photos, price, sale price,
  quantity, category, link, shop, alternative link and shop, size/colour/model, description, stars, second hand and
  group of options. Money: name, amounts, description, stars. Gift card: name, company or shop, link, amounts,
  category, description, stars. "Back to the defaults" restores the earlier rule. Marking a gift as received is
  always allowed.
- The server enforces it on every change (fields, adding, ordering, removing or replacing photos): a new value of a
  locked field is refused with a message saying why (fixed by the admin, or taken by somebody); an unchanged value
  passes. The photos of a new gift still go up for 15 minutes after creating it, also when photos are "Never".
- Safety kept: an option somebody chose never changes group (so "Always" is not offered there); with "Always", the
  quantity never drops under what is reserved and a minimum amount never rises above what somebody already promised.
- The gift form disables exactly the locked fields (a disabled field now looks it: faded, dashed border), shows the saved photos read-only when they are locked and, while
  creating, says which fields will not change after saving. A covered gift shows "Edit" whenever something of it may
  still change.
- One save that touches a reserved gift several times (its fields, then its photos) tells each giver once (a change
  they were told about in the last 10 minutes and have not read is not repeated).

### Christmas background
- **The photo is back** behind every page, faint and blurred: since 16.4 the page's own background colour covered it
  (the photo and its veil sit behind the page). The page has no colour of its own any more; the photo is drawn softly
  blurred (the files themselves and, where supported, a few pixels more on screen) under a lighter veil, in both
  themes, with text still readable.

## 16.4.1 — 2026-11-30

Hotfix. No database change (16.4.0 ↔ 16.4.1 is only images); 16.1.1 still jumps straight here with the same four
migrations. Guides updated: `deleteme.current_deployment.upgrade.md` (with how to leave maintenance on 16.1.1 if
needed), `deleteme.upgrade.md`, `deleteme.deploy.md`, `deleteme.current_deployment.env`. (Message 37.)

- **The admin can sign in during maintenance.** Since 16.1 the page turned read-only in maintenance and refused every
  write in the browser — the sign-in too, so an admin who signed out could not come back. Signing in and out now reach
  the server (which still lets only the admin in), and the page works normally as soon as the admin is signed in.
- **Maintenance with an automatic end**: Admin → Settings → "Ends by itself at" (or in 30 min / 1 h / 2 h / 4 h; at
  most 30 days ahead; empty = until turned off). Past that moment every part of the app sees the site open (the
  setting is computed, and the server also writes "off" once, never over a maintenance started again meanwhile);
  members' pages notice within their 15 s check. The sign-in page, the maintenance page and the members' notice show
  "we should be back around …". Turning maintenance on or off always sets its end, so an old end never cuts a new
  maintenance short. Stored as the setting `maintenance_until` (a row of `settings`, no schema change).

## 16.4.0 — 2026-11-30

Upgrades 16.1.1 straight to 16.4.0 (and 16.2 / 16.3.x): one new migration, `016_05_profile_photo_sizes`, additive
and in one transaction — the photo copies' size list also takes 16 and 64 px, every photo missing a copy goes back to
the background job, and a new gift's default wish is one star (rows already saved keep theirs; no id, row or file
changes). **A new installation is the 16.4 schema at once** (`server/assets/schema/current.sql`, not 16.1 plus its
upgrades): its migrations are recorded as contained, so later releases upgrade both alike; `tests/db/upgrade.sh`
proves that a new installation, the migrations one by one and a 16.1 database with data upgraded to 16.4 have the
very same schema (pg_dump and the schema description). Three guides: `deleteme.current_deployment.upgrade.md` (the
family's 16.1.1 on LXC → zot → DigitalOcean), `deleteme.upgrade.md` (any 16.x) and `deleteme.deploy.md` (new),
plus `deleteme.current_deployment.env`. (Message 36.)

### Photos
- **Profile photos in three steps**: a 16 px WebP copy at once (slightly softened), then 64 px, then the photo
  (256 px); copies made at upload and, for photos saved before, in the background after the upgrade (20 a minute).
- Every photo, in every size (profile photos too), is kept on the device; the list of what to keep is asked every
  hour (was 3), so copies made in the background after an upgrade arrive soon.

### Stars and second-hand
- **1 to 3 stars** next to every gift (cards, groups, the options of a group, the gifts one gives): half over one
  another on a small frosted gold plate as wide as they are (≈ 80 % opaque, blurred background, solid stars). A group
  shows its most wanted option's stars; the group's list shows each option's.
- **Second-hand is fine** as a green plate with the recycling symbol, the same way (on a group when any option may be
  second-hand). The details keep their stars and text.
- The "9 options" and "3 photos" labels get the same frosted plate (more opaque, blurred).
- A new gift starts with **one star** (was two).
- **Explore is always ordered by wish**: most wanted first; with the same stars, second-hand first. The order
  selector is gone.

### Navigation and account
- **Account menu**, one option per line: the name (not a button), install the app, notifications, profile, my list,
  theme (💻 / ☀️ / 🌙, changes in place and the bar's button follows), language (changes in place), about, sign out.
- **The bell shows only while something is new**; the menu's "Notifications" opens the same panel any time.
- Icons animate on hover (the gear turns, the bell rings…); the photo lifts, the menu button nudges.
- The active section's focus ring no longer sticks out of the top bar.
- Light buttons get a soft shadow (they read as raised above the surface).
- **Sharing a list is gone**: a list's address only opens for the family's signed-in members.
- Changing or removing the own profile photo asks first (a dialog).
- The admin sees the **version** on every administration page.

### Remembered sessions
- The home page with a valid session shows the member's home at once; without one, the landing page; with a
  remembered session that ended (expired, or every session ended by an upgrade), the sign-in form says so. A plain
  marker cookie on the page's host ("this browser had a remembered session", no identity) and a session cookie the
  server no longer accepts tell the cases apart; the landing page asks the API once more for a session the page's
  server could not see (the API on another host) and hands it over.

### Faster pages
- A page opened again in the same tab shows its last data at once and is brought up to date in the background, with
  the Lottie bauble spinner meanwhile (explore, lists, home, reservations, finances).
- The device keeps more: 600 API answers and 400 pages (were 300 and 260), for 30 days.

## 16.3.2 — 2026-11-29

Upgrades 16.1.1 straight to 16.3.2 (and 16.2 / 16.3.x): one new migration, `016_04_alternative_store`, additive
only (two empty columns and their checks, one transaction); every gift stays as it was. Five guides:
`deleteme.deploy.md` (new installation), `deleteme.upgrade.md` (any 16.x, any setup) and, for the family's LXC →
zot → DigitalOcean setup, `deleteme.upgrade.from-16.1.1.md`, `deleteme.upgrade.from-16.3.0.md` and
`deleteme.upgrade.from-16.3.1.md` (replacing `deleteme.current_deployment.upgrade.md`). (Message 35.)

- **Another place to find an item**: an alternative link and an alternative shop, both optional (`gifts.alt_url`,
  `gifts.alt_store`; items only, checked like the main link and shop by the form, the API and the database). The
  form shows them under the main link while the admin shows links; the details list them under "Also at" and the
  card adds "also at …". The search looks in the alternative shop too. A gift somebody took keeps its links, while
  its shops (main and alternative) may still change. The price with discount stays the main link's.

## 16.3.1 — 2026-11-29

No database change: 16.3.0 → 16.3.1 is only new images (and back again, the same way). 16.1.1 still jumps straight
here (the migrations of 16.2 and 16.3 run on the first start). Guides: `deleteme.upgrade.md`,
`deleteme.current_deployment.upgrade.md` (both starting points) and `deleteme.deploy.md`. (Message 34.)

### Offline and maintenance: usable, read-only, told once
- The message opens **once per outage** (offline, and maintenance separately; a new maintenance message counts as
  new), remembered on the device for 3 hours across pages, tabs and the app opened again. Afterwards only the thin
  bar shows; a tap opens the message again.
- It never blocks the page: the thin bar (red offline, blue maintenance, green when it is over) moves the page down
  instead of covering the header; the message is a small card at the bottom where only the card takes taps, with ✕.
  Maintenance no longer pushes a banner into every page.
- Gift details and group options open from what the page already shows whenever the server cannot answer (also in
  the moment before the page noticed it was offline), without an error.
- The same connection notice ("your connection is failing", "the server has trouble") shows at most every 10 minutes.

### A copy of everything on the device
- The background copies now cover **every** family member's page (was 40) and the about page, up to 220 pages per
  round (the device keeps 260); signing in starts a round at once.
- The browser is asked to keep the site's copies (persistent storage) where that never shows a question (an
  installed app, or browsers that decide by themselves; not Firefox's prompt outside the app).
- Photo copies outlive a new version of the site (they never change): an upgrade no longer empties them.
- Offline, a page not saved yet lists the saved ones by their titles.

## 16.3.0 — 2026-11-29

Upgrades 16.1 and 16.2 in place, also 16.1.1 straight to 16.3 (`docker compose down`, new images,
`docker compose up -d`; `deleteme.upgrade.md`, and `deleteme.current_deployment.upgrade.md` for the family's
LXC → zot → DigitalOcean setup). One new migration, `016_03_photos_sale_price`: additive only, in one transaction;
every existing gift keeps exactly its photo, link and price. (Message 33.)

### Photos
- **Up to 7 photos per item.** The main one stays in `gifts.photo_id` (what every list shows); the others live in
  `gift_photos` (positions 1–6). Removing one, deleting or discarding its gift, or deleting the account releases its
  photo through a trigger, so the housekeeping deletes it like any other unused photo.
- `POST /gifts/:id/photos` adds one (multipart, rate-limited); `PUT /gifts/:id/photos` `{ order }` sets the order
  (the first becomes the main one; photos left out are deleted). Only the owner, only items, only while nobody took
  the gift and photos are on. A gift's `photos` lists them all (main first) with the viewer's signed addresses;
  visibility, offline caching and smaller copies treat every photo like the main one.
- The form manages them on creation **and when editing**: add (camera, file, drop, paste — each through the crop
  step), make main, move, remove. Saving removes first (keeping one old photo while new ones arrive, so a required
  photo is never missing), uploads, then saves the order; failed uploads are reported, the rest is kept.
- The details show a gallery: the chosen photo whole (arrows, ← →, swipe, zoom button) and the small copies beside it
  (below on phones), only when there are several; the main one first. Cards show how many photos a gift has.
- **Minimum 256×256** (both sides, whatever the proportions; was 512×512). A gift photo is stretched without
  deforming up to every size: stored fitting 4096 px (`IMAGE_UPSCALE`, now on by default; an explicit `false` keeps
  the uploaded size) and copies fitting 512 and 1024 px, stretched when smaller (profile photos are never stretched).
  Photos saved before get their missing copies from the background job (the migration only clears their "done"
  mark); one stored smaller than its 1024 copy answers its whole size with that copy, and a copy not made yet is a
  stand-in that nobody keeps.

### Prices
- **Price with discount** (`gifts.sale_price`): only for items with a link and a price, and below it (checked by the
  form, the API and the database). Shown as information on the card and in the details; budgets and spending keep
  counting the price (or the giver's "price I got it for"). It goes away with its link or its price.
- A currency change rescales the price with discount (kept below the new price) and, fixing 16.2, what givers said
  they really paid.

### Smaller changes
- Stars from 2 up on every gift view (cards, group cards and options, details, reservations), not only at 3.
- "Add an option" to a group offers only the group's kind (groups hold gifts): never money nor a gift card.
- Background: a bit more blurred where the browser supports CSS filters, and fainter.

## 16.2.0 — 2026-11-29

Upgrades 16.0 and 16.1 in place: `docker compose down`, new images, `docker compose up -d` (step by step, with backup
and rollback: `deleteme_upgrade.md`). One new migration, `016_02_upgrade`, additive only and in one transaction.
Nothing is deleted or moved: 16's `bootstrap.json` is kept as `bootstrap.v16.json`, its network settings as
`network_v16`, its single bucket untouched. `.env` and `docker-compose.yml` of 16 keep working as they are. Every
session is closed once (new deployment), as with every release. (Messages 30–32; message 31's "new deployment, no
compatibility" was overridden by message 32.)

### Upgrade from 16
- **Database** (`016_02_upgrade`): `store_files.bucket` (primary key `(bucket, key)`), photo sizes per image
  (`images.variants`, `variants_done_at`, `variants_attempts` + a partial index), `paid_amount` on reservations (kept
  while an account is frozen), money and gift-card pledges checked against the minimum only. Tested on PostgreSQL 16:
  a 16.1 database with data upgrades to the same schema as a fresh install and keeps every row.
- **Files**: four buckets (`assets`, `profiles`, `gifts`, `app`) beside 16's one. On start-up (then hourly until
  done) every file is COPIED to its new bucket; a file not copied yet is read from the old bucket, so nothing looks
  broken meanwhile. A key that may not create buckets keeps that kind of file in the old bucket.
- **Addresses**: 16's settings become entries with the SAME public addresses (`<apiPath>/v1` on each host, also
  `/v1` at the root of an API-only host; photos at `cdnPath`, also at the root of a photo-only host). Tested with the
  family's whole 16 configuration (17 API and 33 photo entries, all valid, no conflicts).
- 16's `docker-compose.yml` health check (`/api/v1/health/live` from inside the container) still answers;
  `/site/<file>` (16's address of the site files, in e-mail web copies and installed apps) redirects to the
  assets bucket.
- Smaller copies (256 / 512 / 1024 px) of every existing photo are made in the background, 20 a minute; the stored
  photo serves meanwhile.

### Addresses: nothing fixed in the code
- The API answers at each of its **entries**, in priority order with fallback (any host + path, a path alone on
  every page host, `http://app:3000/…` for Docker's own containers); the buckets at `<file entry>/<bucket>/<key>`,
  one entry picked per file (rendezvous hashing: stable, no hydration mismatch). No hard-coded `/api/v1`: the
  internal `/_api/v1` and `/_cdn/<bucket>` answer only to the app itself.
- `SITE_HOSTS`, `API_ENTRIES`, `CDN_ENTRIES` in `.env`: used before the setup, and applied over the saved values
  once, at the first start after they CHANGE in `.env` (validated like a save in the panel).
- Reserved paths come from the build (pages, routes, public files) plus the configured first segments: no member may
  be named like one; moving the API onto a name a member has is refused.
- Session handoff: when the API's host cannot share the session cookie with a page host (LAN address vs domain),
  signing in carries the session to the page's host with a 60-second, single-use token sent by POST.

### Security
- **Credentials never travel in a URL.** Every form is `method="post"` (checked by `scripts/check-form-methods.mjs`
  in `yarn lint`); signing in works without JavaScript (`POST /auth`, 303 redirect); a page address that still
  carries a user name or password is redirected (303, no-store) to the same address without them, and logs mask
  secrets and tokens (`redact.ts`).
- Face ID / Touch ID / passkeys and password-manager hints removed (their tables stay, unused).

### Photos
- Tiers: lists load ≤256 px; a gift's details show 256 at once, then 512, then 1024; the zoom shows 1024 at once
  while the whole photo (≤4096) loads, and both go back to the smaller size when closed; every size is cached by the
  browser and the service worker, and only checked with the server for updates.
- Every photo the member can see is cached for offline use, viewed or not (up to ~1 GB, 365 days, oldest first).
- Uploads are never cropped or enlarged unless the member does it: the editor starts at the original size, with
  zoom, displacement and width / height (X and Y) crop.

### Gifts
- A gift someone already took: its owner may only change description, size/model, priority and store.
- "Price I got it for" on a taken gift: the giver's real budget counts it instead of the asked price.
- Money and gift cards: a giver may give more than the maximum (after confirming), never less than the minimum.

### Development and production fixes
- Dev server: any host name, optional `DEV_BASIC_AUTH`, `DEV_HMR_CLIENT_PORT`, Nuxt DevTools, no year-long caching of
  dev files (the "MIME type" / `entry.js` import errors), a self-removing service worker; icons, background and blur
  restored; the setup and user creation no longer hang (mail is queued, F5 safe).
- Production: background no longer over-blurred; maintenance mode shows the cached page instead of "private page";
  offline answers are a proper 504 JSON (`errors.offlineNoCopy`) instead of `ERR_FAILED`; hooks registered before
  `await` (NUXT_E1005-class warnings); password strength gets 30 s warm / 120 s cold.

## 16.1.1 — 2026-11-28

Corrections to the e-mails (message 29). No migration; upgrades 16.0 and 16.1 in place.

- **Buttons and links no longer go to `localhost`.** The site's address for links used to be the FIRST exact
  frontend address, so a list like `["http://localhost:3000", "https://lista.example.com", "*"]` (a setup made
  through a tunnel) or one with only `"*"` mailed localhost links. Now: the first PUBLIC address (https first;
  never localhost, an IP or a `.local`/`.lan`/`.internal` name while a public one exists); else the public
  address the admin last opened the panel at (remembered from the admin's own page loads, https taken from the
  request or from the page it came from); else the old order. The same preference picks the photo address and the
  host the watchdog checks with. Stored network settings that fail validation are now logged instead of silently
  falling back to "accept anything".
- **The "open it in your browser" link is on by default**, at the site's own address. *Administration → Mail* has
  a switch for it and an optional other address (a local address saved by an earlier setup is ignored while the
  site has a public one). Before, it only appeared when an address had been typed.
- **The mail page says where the links go** (and warns, in yellow, when that is a local address), and the test
  e-mail's answer says it too, plus whether the "open in the browser" link went with it; that answer stays under
  the form.
- **E-mails are light only**: no dark variant any more, and the message declares itself light-only
  (`color-scheme: light only`) so Apple Mail, iOS Mail, Outlook for Mac and Thunderbird keep it light; the web copy
  looks the same. (Gmail's and Outlook's apps may still force their own dark mode on any e-mail.)

## 16.1.0 — 2026-11-28

Upgrades 16.0 in place (one new migration, `016_01_store_files`). Every session is closed once (new deployment
identity) and every money and gift card picture is drawn again once (new WebP quality).

### Stability
- **"Cannot set headers after they are sent"** (HEAD `/favicon.ico` and the password list, 130+ times in the
  problem log): the deployment header was added in a response hook that runs after a streamed or HEAD answer has
  already left. It is now set when the request arrives; the page security hook skips answers already sent.
- **NUXT_E1001 on `/explore`**: server rendering keeps the Nuxt context across every `await`
  (`experimental.asyncContext`), so a composable reached after an await no longer fails.
- **Image work no longer starves the server**: sharp holds one thread of Node's pool for its whole run, and that
  pool also serves file reads, DNS lookups and password hashing. The pool has 16 threads (`UV_THREADPOOL_SIZE`,
  set in the Docker image and the systemd unit) and image work takes at most 4 at once for requests and 1 for the
  background pictures (`image-work.ts`), so health checks and pages answer while pictures are drawn.
- **`/api/v1/settings` no longer waits for the file store**: the store's health (write, read back, delete) used to
  run inside that request every 30 s (seconds when S3 is slow). It now runs in the background; the request takes
  the last known answer. Health checks share one database ping (reused for 2 s, 4 s time limit) instead of one per
  caller, and the system health is measured once for callers arriving together.
- Log rotation compresses on the thread pool (it blocked the server for up to a second per 8 MB chunk).
- The clean-up job runs each step on its own (one failing no longer skips the others) and never overlaps itself.
- After the mail server refuses an alert e-mail, the next try waits 15 minutes instead of retrying with every new
  problem.
- *Mark as reviewed* in the problem log works again (it expected 64-character ids; problems have 32).

### Logs: on the photo address, under a random UUID, read in a window
- **Each problem of the log opens in a window**: kind, count, first and last time, status, the stored detail
  (where, when, stack) and every occurrence found in the log files with 6 lines before and 3 after (current file
  first, then the newest archives). The excerpt can be copied or saved; the whole file opens from there too.
- **The log is no longer behind `/logs/`** (HTTP Basic, which ended in a redirect loop behind some proxies): the
  admin's *View* / *Download* copies the file to the file store as `_logs/<random uuid v4>.log` (or `.tar.gz`) and
  the browser opens it at `…/cdn/_logs/<uuid>.log` on the photo address. One request, no password dialog, no
  redirect. The copy is never listed, cached or indexed, answers for 24 hours (or until a newer copy of the same
  file replaces it) and is then deleted by the clean-up job. `/logs/` is gone.

### Pictures: one WebP quality, SVGs rasterized once
- **Every WebP is lossy at 87 %** from one setting, `shared/config/webp.ts`: uploads and avatars, the default
  picture, the money and gift card pictures, the photos prepared in the browser (a file still too heavy is made
  smaller in pixels, never in quality) and the site's backgrounds (`yarn icons`).
- **A rasterized SVG is kept, never rasterized again**: the money, generic and catalog cards were already kept;
  now so are the cards drawn from a company's site (once per look: same name, colors and logo), the default
  account picture, and WebP twins of the default gift and person pictures (`/site/gift-default.webp`,
  `/site/avatar-default.webp`, drawn once from their SVG, kept under its fingerprint and cached by the installed
  app; the SVG stays as fallback). A drawn picture is copied to each gift as it is: no decoding or encoding again.
- The kept drawings are listed in `store_files`; the clean-up job deletes those nobody used for 90 days.

### Installed app (PWA) cache housekeeping
- Every copy remembers when it was saved; on start-up and at most every 10 minutes the worker cuts each cache to
  its limits: 400 photos (30 days), 90 pages (21 days), 300 API answers (14 days), oldest out first. When the site
  uses more than 250 MB or 70 % of the browser's quota, or a write is refused, the private caches are cut to a
  third. A refused write never breaks the page being opened (it used to show the offline page).
- The admin's copies of the log are never intercepted or kept by the worker.

## 16.0.0 — 2026-11-28

**New deployment line: no upgrade from 15.x or earlier** (start-up refuses those databases and asks for a new,
empty one).

### Pictures of money and gift cards, drawn by the server
- New drawings from the given SVGs (bills and coins; a card with a ribbon), kept in `server/card-art/` with the
  fonts their words use (Gelasio and Arimo, OFL). The server turns them into WebP itself (sharp/librsvg, the words
  converted to outlines with opentype.js so every server draws the same letters). The old pre-rendered WebPs and
  their render script are gone.
- **Gift cards take their company's look** when they have a link: the server visits the site in the background
  (unless it finds a captcha or a bot wall) and draws the card with
  1. the base color of the company's logo (the average of its main color group; a white, black or grey logo takes
     the site's main color instead),
  2. the background patterns recolored in the site's colors, subdued and at most 50 % opaque (removed when the
     words would not read on them),
  3. the logo (or the favicon) instead of the emblem, rotated with the card, with a contrasting outline,
  4. the company's name instead of the "logotype" (15 characters at most, cut with "…"), with an outline.
  Shadows, reflections and the ribbon always stay; on a yellow card the ribbon turns red.
- Every part falls back alone: no name → no name; no logo (or only pictures without real transparency: JPEG, or
  PNG/WebP/JXL with an opaque background) → no logo; nothing at all → no logo layer; no color → the drawing's own
  colors. Without a link, or with nothing found, the card is the generic one: the drawing without its logo layer
  (never the template's emblem or text).
- Visits are safe: only http/https on ports 80/443, public addresses only (checked on every redirect, the
  connection pinned to the checked address), size and time limits, SVG logos stripped of scripts and external
  references before they are drawn.
- A background job does it all on its own, **one gift at a time** (with a pause between gifts), and swaps the
  picture in the file store and the database: the new picture has a new address, so no cache shows the old one.
  The site is read once per link (kept with the gift), read again when the link changes, retried later when it did
  not answer. Open pages notice new pictures by themselves and refresh their lists (and at once when the
  connection comes back); nobody is told anything.
- **Admin switch** *Gift card pictures → Cards in each company's colors* (on by default): turning it off draws
  every card again as the generic one, turning it on draws them again with what was already read (no new visits).
  Hiding gift card links does the same as turning it off.

### Catalog of known companies
- 222 companies that sell gift cards in Chile or online (department stores, supermarkets, home, technology, games,
  streaming, transport, food, cinemas and malls, books and art, fashion and sport, beauty and optics) come in
  `server/card-art/brands.json` (114 KB, no pictures): their domains, the name as it is written, its style
  (font, capitals, hidden when the logo already spells it) and a theme already settled for contrast (base color,
  pattern colors and opacity, ink and outline of the name, red ribbon on yellow). The list is in `docs/BRANDS.md`.
- A gift card whose link belongs to one of those domains, or any subdomain, takes everything from the catalog:
  nothing about it is worked out again. Only the logo is read, once per company, from the address the catalog
  keeps on the company's own site (`brand_logos`, shared by every gift card of that company). The card is drawn
  once per company and copied to each gift.
- Admin switch *Use the catalog of known companies* (on by default); off, those sites are read like any other.
- `yarn brands:catalog` (maintainers, with Internet) rebuilds the file from `scripts/brand-catalog/companies.json`,
  where a company can fix what its site does not say well (colors, logo address, no logo, name style), and writes
  contact sheets to review.

### Reading company sites
- Sites with very long headers (DC Shoes sends a 16 KB Content-Security-Policy) are read (Node's 16 KB default
  limit is raised for these visits).
- A page that answered normally is not taken for a captcha because it carries Cloudflare's bot script or a form's
  captcha (McDonald's, Rappi, Lápiz López were): it must also be nearly empty and say nothing about itself.
- Logos of many colors (Arte59's stripes) give the site's main color instead of a muddy mix; a logo's outline now
  answers to the logo's own color (light around a dark wordmark), not to the card's.

### Gift cards in the form
- The category is hidden for gift cards by default and can be turned on in *Settings → Fields* like any other.
- The link is required by default (required / optional / hidden).
- No picture box for money or gift cards (their pictures are always the server's).
- iPhone and iPad: a **Paste** button next to the link (Safari's long-press menu needs a tap, a pause and another
  tap to show "Paste").

### "Keep me signed in"
- Ticked: a persistent cookie for the admin's session days, now **renewed for the full period while it is used**.
- Not ticked: the session lives only while a page is open. The last page to close tells the server (beacon) and the
  session ends a minute later unless a page answers (a reload or another tab does). Open pages ping every few
  minutes, so a session nobody keeps alive ends after 30 minutes (a browser that was killed). A tab the browser
  restores later is signed out at once ("The session ended when the page was closed"). The token is refused from
  then on.
- The checkbox says "Keep me signed in" with a one-line explanation.

### Install
- Two admin switches: the "Install app" button (menus and profile) and the floating install notice, each on or off.
- iPhone and iPad: "Only from Safari" and the shortest steps, one per bullet.

### Fixed
- sharp's SVG loader is blocked for uploads (defence in depth); the server's own drawings (default avatar included)
  now open it only while they are decoded, one at a time, instead of failing once an upload had blocked it.

## 15.0.0 — 2026-11-28

**New deployment line: no upgrade from 14.x or earlier** (start-up refuses those databases and asks for a new,
empty one). Photos are now stored under the account id instead of the username, so an old file store does not fit
either.

### Groups of options (alternatives)
- An ordinary gift can be *one option among several* (the same handbag in green, red or blue): the person asks for
  ONE of them (or for the group's quantity in total), never for all. A short choice before the "no guarantee" note,
  *Single gift* selected by default; a new group by name or one of their groups.
- The multiplier belongs to the group: 3x handbag = three handbags across all colors, and "some at a time" or "all
  together" applies to the whole group.
- Givers see one card with a mosaic of the options' photos (up to four, "+N"), the price span and "asks for one" /
  "asks for 3 in total". Opening it lists every option: one choice (radio) when one is asked for, a counter per
  option otherwise. Some at a time: 1 red + 1 green, then someone else takes 1 red and the group closes. All
  together: one giver chooses exactly the n units in any mix (1 green + 2 red) and gives them back as one.
- An option somebody gives cannot change group; an empty group disappears; the group's count never drops below what
  is taken; a group is counted once in the list totals; season rollover keeps the free units of a partly given group.
- The owner renames the group and adds options from the group's window; the gift's detail says "Option of…" with a
  button to all options; "Reservations" names the group.

### Everything can be changed later (except the regional structure)
- The admin's username (chosen at setup) can be changed in *My profile* with the current password; the session
  stays open. Members keep theirs.
- A currency change also converts the gift-card amounts set aside for a blocked giver, and locks pledges and
  reservations while it converts (prices, ranges, pledges, card amounts, budgets, expenses, extra gifts and the
  admin's limits were already converted).

### Fixed
- **"No internet connection" while online** on sites whose API lives on its own host (`api.example.com` with path
  `/`): the connection check asked only the first API address of a shuffled list, which could be Docker's internal
  `http://app:3000`. The browser now skips addresses it can never reach (plain http from an https page, names
  without a dot) and the check asks every address: online when any of them answers.
- A request for the bare `/api`, `/cdn` or `/site` (e.g. `https://api.example.com/`) answers a plain JSON 404 instead
  of rendering a page; unknown page addresses no longer print a stack trace as a "fatal" error in the log.

### Mail
- Each message carries its own Message-ID (`<uuid@sender domain>`), shown in *Activity → Mail* as the Gmail search
  that finds it in any folder (`in:anywhere rfc822msgid:…`); the SMTP2GO API's own id is shown when that transport
  is used.
- The pictures' Content-IDs are full ids (`mail-header.jpg@mail.example.com`, RFC 2392) for forwarders that parse
  and rebuild messages (addy.io, SimpleLogin); the Microsoft-only `X-Auto-Response-Suppress` header is gone.

## 14.0.0 — 2026-11-27

**New deployment line: no upgrade from 13.x** (start-up refuses a 13.x database and says to use a new, empty one).
From 14.0 on the schema moves forward with permanent migrations, as in 13.

### Fixed
- Field headings (`<legend>`) shown one letter per line in Safari: no fieldset is a grid or flex box any more (the
  layout lives in a `<div>` after the legend); checked in Chrome, WebKit and Firefox, desktop and phone widths.
- Currency labels show only the symbol (`$`, `€`, `£`…), never letters.

### Gift cards (third kind of gift)
- Company or shop, description, an amount range and a link; claimed once, for an amount inside the range that the
  giver chooses; a fixed, non-replaceable picture (purple card, WebP 1024 px, no added margins).
- Unnamed gifts show "Dinero" / "Giftcard"; the admin table *Activity → Money and gift cards* shows who gives whose
  money or gift card and how much (members never see it).

### Money
- Its own fixed picture (bills and coins). Each person pledges once ("their copy") and the gift leaves *their*
  available list; it stays available for everybody else.

### Fields as the admin sets them
- Every field of each kind is *hidden*, *optional* or *required* (red asterisk / "(optional)"); hidden fields are
  never shown and keep their saved value; the maximum of money and gift cards is always required.
- Highest amount of any gift (default CLP 100 000 000) and the maximums money and gift cards start with; amounts
  saved under a higher maximum stay valid until they change. The limits convert with the currency.

### Quantities (x2, x3… for ordinary gifts)
- One reservation per giver and gift with its units; the owner says whether givers may take some units or must take
  them all; takers take every free unit by default; partial release when allowed.
- With quantities turned off, existing counts stay (not editable), givers take every free unit and release all or
  nothing; the database refuses lowering a count below what is held.
- Season rollover keeps the free units of a partly given item.

### Connectivity
- Offline after the admin's number of failed checks (3, 3 s apart): a discreet red message (10 min) that folds into
  a thin red bar; it says whether the network or the server is failing; the site is read-only from the device's
  copies (pages, lists, profiles, settings, gift details); back online it turns green, every view reloads and a
  notice comes from the top.
- Slow link (> 5 s or lost packets): a yellow notice from the top, at most once every 5 minutes. Passing problems:
  3 s, only when they repeat. Stability alerts only for the admin.
- Maintenance: members browse their saved copies (no request reaches the database; only the health check, which
  answers from memory) under a blue banner that pushes the page down until it ends, then green, then gone.
- Every change waits for the server's confirmation (the notification badge included).

### Network and deployment
- Address ranges in origin lists (`http://10.0.18.0/24:80`), path entries for the API and photos
  (`https://example.com/s3`), and hosts listed only for the API or photos answer at their root too.
- `APP_IMAGE`, `DB_IMAGE`, `STORAGE_IMAGE` (registry or `docker load`), S3 keys from `.env`, and
  `docker-compose.lan-ports.yml` for the API and photos on their own ports.

## 13.0.0 — 2026-11-27

**New deployment line, and the last one: no upgrade from 12.x.** From 13.0 on the schema only moves forward with
permanent migrations, checked by checksum; an installed 13.x updates in place.

### Fixed (also broken in production 12.x)
- The **service worker never started** (a placeholder left unfilled): nothing was cached and nothing worked offline.
- jsonb keys were camel-cased by the database driver: allowed/blocked password **symbols** could not be saved,
  `fast-password-entropy` (and other engines) could not be switched on, mail templates could not be switched off.
  Symbols are now kept verbatim through the sanitiser.
- After the setup the admin landed on the sign-in page (the session was issued before the deployment ID existed).
- `/logs` redirected to itself forever. Lottie files 404 outside Docker. Passkey button offered on IP addresses.
- Negative money is written `-$5 000` (was `$-5 000`); byte sizes use the locale's decimal separator.

### Forms and layout
- Every required field shows `*` (with a "* Required" legend in that form); every other says "(optional)"; a lint
  check keeps it so. Field headings no longer break one letter per line.
- The admin's "link or shop optional" and every required-field choice apply at once to new gifts and sign-ups.
- iPhone: no zoom on focus (16 px inputs on touch screens, `maximum-scale=1`), safe-area margins, nothing wider than
  the screen; filters and sizes stack on narrow phones instead of cutting labels.
- Blur: one pre-blurred background, glass never blurred twice, solid with "reduce transparency".
- Top lights move at the same speed on every screen width. Show/hide password uses Font Awesome icons.

### Accounts and setup
- The photo is optional everywhere: the default avatar is stored as a WebP (also for older accounts, by a sweep).
- Camera on any device with a camera: fallback chain, camera picker, clear errors, *Choose a file* always.
- Passkeys (sign in and manage them in Settings), iCloud Keychain password rules, "Remember me on this device",
  first sign-in opens the profile.
- Setup: region first (the rest follows its language), any admin password, a sender that works when the site is
  opened by IP.

### PWA, offline and push
- Saved copies of the member's pages and photos, smart warm-up, a thin red "offline" bar, writes disabled offline,
  timeouts and retries on poor connections, "back online" notice.
- Web Push (VAPID) switched on by the admin and enabled by itself for members; test and per-device switch in
  Settings; safe with several app instances.
- QR codes removed (a share button copies the link or opens the device's share sheet).

### Budget
- A marker on *Reservations* in every navigation (green, amber from 90 %, red over budget), rendered on the server,
  and a persistent notice in the budget card.

### Migrations
- Single `001_init` for the new line; `schema_migrations` stores each file's SHA-256; start-up refuses unknown or
  edited histories without touching them; `yarn check:migrations` and an upgrade test guard future migrations.

## 12.0.0 — 2026-11-26

**New deployment line: no upgrade from 11.x.** Deploy on empty volumes. The request of message 16 was sent again: it
was audited point by point against the code (checklist in [STATUS.md](STATUS.md)) and the gaps were closed.

### First-load fixes

- Capture the route during Vue setup before the deferred Open Graph callback reads it, fixing `NUXT_E1001` on SSR.
- Load public settings before the session; skip session reads and guest-page refreshes while setup is pending.
- Preserve expected API errors through the Nitro error hook, and log genuine pre-database failures without trying
  to store them in a database that has not been configured yet.
- Smoke checks now require the server-rendered Open Graph URL, the redirect to `/setup` and the setup-pending
  session response.

### Setup
- **Every screen** of the setup shows a 🐳 note: which fields to leave alone with Docker, or that nothing there
  depends on Docker (code, region, language, administrator, mail and its test, paths, access and review included).
- The new database password can be **generated at random** (setup and panel).

### Everything editable again
- *Administration → Infrastructure → Site keys*: the panel shows a fingerprint of `JWT_SECRET`, `PASSWORD_PEPPER`
  and `SETTINGS_KEY` (never the value) and can replace `JWT_SECRET` (every session ends, e-mailed links stop working,
  the admin signs in again) or `SETTINGS_KEY` (the stored mail secrets are opened with the old key and sealed with the
  new one; the old key comes back if that fails). Typed values need 32 characters; empty = random. It asks for the
  admin's password. `PASSWORD_PEPPER` cannot be replaced (every password would stop working); keys set in `.env`
  change only there.
- Keys read from the keys volume are re-read every 30 s, so the sentinel follows a replaced key without a restart.

## 11.0.0 — 2026-11-26

**New deployment line: no upgrade from 10.x.** Deploy on empty volumes.

### Pictures
- **Default avatar** and **default gift** pictures (SVG site assets, cached offline) wherever a person or a gift has
  no photo or the photo cannot be loaded; the initials avatar and the per-place placeholders are gone.

### Sanitising at every step
- While typing (every text field, caret kept, failures never block typing; secrets untouched), before sending (JSON,
  queries and upload fields; oversized or too deep data refused with a message), on receipt (before validation; 413
  for oversized data), while processing (schemas), before each query (every bound value, transactions included),
  in the database (a trigger cleans every written row), before answering (every JSON response, private by default)
  and on arrival in the browser (every response; pictures only from safe sources).

### Security
- The page's Content-Security-Policy follows the network settings (API and photo addresses); photo responses set
  `Cross-Origin-Resource-Policy` by site relation.
- Changing addresses, photo storage or database asks for the admin's password again; connection tests are rate
  limited and only return a short error line; a new database password cannot contain hidden characters.
- The setup code is deleted once the site is installed (and only exists while the setup is pending).
- `yarn lint` includes a Trojan Source guard (hidden or bidirectional characters in sources).

### Structure
- Layouts built from `LayoutShell`, `TopBar` and `BrandLink`; forms from `FormField` (scoped slot), `FormCard`,
  `SaveFooter`, `ChoiceChips`, `ConnectionTestRow`, `ConfirmPasswordField`; nine form composables share
  `useSchemaForm`; pictures share `useImageFallback`.
- Dead code removed (an unused unit-of-work module, unused repository queries, error helpers, type aliases and
  constants).

### Tests
- `yarn test:coverage` (V8 coverage of the unit tests), `yarn test:docker` (integration and smoke tests on a
  temporary stack that is removed afterwards), `yarn test:smoke` (read-only checks of any running site); CI runs the
  smoke tests around the integration suite and the unit tests with coverage.

## 10.0.0 — 2026-11-26

**New deployment line: no upgrade from 9.x.** Deploy on empty volumes.

### First-run setup
- On the first start every page leads to **/setup**; the person with the **setup code** (printed in the log, kept in
  the keys volume) becomes the administrator. Screens, sliding like the sign-up flow: region (fixes the profile
  structure for good; detected from the device, else `en_GB`) → language, format and time zone → keys (keep, type or
  generate) → database (test, optional new password on the server, save + migrate) → administrator → site addresses
  (one per line with **+**, `*` and wildcards) → API addresses and path → photos (Garage, any S3 or a folder; test) and
  photo addresses and path → mail (provider presets with ports and security; saved, then a test message) → trusted
  proxies per part and cookie domain → CORS (automatic, custom or `*`) → members' path template → access → review and
  install (the admin is signed in).
- Every field starts with Docker's value; each screen has a 🐳 note on what to leave alone with Docker.
- **Administration → Infrastructure** edits all of it again (identity, addresses, paths, proxies, CORS, storage,
  database), each part on its own, tested first, refusing saves that would lock out the browser doing them.
- `.env` keeps only process tuning; the site's settings moved to the setup and the database. Keys left empty are
  generated into the **keys** volume (one file each) together with `bootstrap.json` (database and storage).
  `ADMIN_RESET_PASSWORD` recovers the admin's password.

### Network
- Any number of addresses for the site, the API and the photos; their public paths (`/api` and `/cdn` by default, `/`
  allowed on hosts without pages) map onto the internal ones; per-part trusted proxies (`docker`, `private`,
  `loopback`, CIDRs); CORS with credentials for listed origins; a cookie domain for sibling names.
- The browser keeps a **randomly ordered list of API addresses per tab** (its own host first when it serves the API),
  moves on when one does not answer and never resends a write.
- Members' own pages live under a **path template** (default `/me/${USERNAME}/`; `${UUID}`, `${PUBLIC_ID}`,
  `${LANGUAGE}` too) checked against the session.

### Storage
- **S3** storage signed by the app (SigV4, no SDK) with **Garage** bundled in Docker; or a folder. Photos stay
  private (signed per viewer) and are served by the app at the photo addresses.

### Access and settings
- Registration **open / on request / administration only** (the sign-up screens adapt); **releasing claims** can be
  switched off (the buttons disappear); **session length** 1–60 days (3 by default).
- The profile structure (sizes, address, phone) follows the region fixed at installation, whatever the language or
  format chosen later.

### The season
- The countdown **stays at zero for 24 hours** with streamers, stars and snowflakes falling, then counts to the next
  Christmas. At that moment claimed things are taken as given and discarded for both sides: reserved and shared
  items, money gifts with pledges and extra gifts past the idea stage.

### Docs
- DEPLOY rewritten for the setup; hardware tiers from absolutely minimal to exaggerated; services on other hosts
  (AWS S3, Postmark…); OPERATIONS for the keys volume and recovery.

## 9.0.0 — 2026-11-26

**New deployment line: no upgrade from 8.x.** Deploy on empty volumes.

### Sign-up
- **A guided flow, one screen per step**, sliding sideways (forward from the right, back from the left; short fades
  with reduced motion) with a **dotted progress bar**: e-mail → confirmation dialog → code → names → username and
  password → photo → phone → birthday → likes → shipping → install the app → waiting for approval → home page with the
  first-visit animation. "Next" unlocks only when the step is valid; going back keeps every value.
- **6-digit codes**, drawn as six boxes but typed in one ordinary digits-only field (paste and the keyboard's
  one-time-code suggestion work). The screen shows where the code went and **who it comes from** (the sender set in
  `.env` and changeable by the admin). A code lasts **30 minutes**; another can be asked for **every 2 minutes** and
  silently replaces the previous one. A complete or pasted code is checked on its own and moves on; a mismatch opens a
  dialog and stops; afterwards the button checks it. The e-mail link still works. The retyped e-mail field is gone.
- Photo: a notice about the camera / photo library / files permission first, front camera on phones. **Required by
  default: family names, photo and phone**; optional by default: birthday, likes, sizes and address — the admin
  changes each one (*family names* is a new switch). Leaving likes and dislikes blank asks first (they help the givers
  the most); they accept simple Markdown.
- The request leaves **in the background** while the install screen shows how to install the app; a problem sends
  the person back to the step to fix.
- Person names are trimmed, their inner spaces collapsed and checked to be letters; passwords are never trimmed.

### E-mails
- **Pictures travel inside the message** (inline `cid:` attachments over SMTP and the SMTP2GO API) and each sits on a
  coloured cell with a styled `alt` text, so blocked or failed images read as badges.
- The admin's **request e-mail** lists names, username, e-mail (verified or not), phone, birthday, address, language,
  request date, IP and device. **Approve / Reject in one click** (a user-activated navigation; scanners and previews
  get a confirm button). **View on the site** asks to sign in when needed and opens the pending accounts.
- "Go to the site" buttons use the **first concrete host in `ALLOWED_HOSTS`**.

### Gifts
- **Money gifts**: a range (minimum–maximum) instead of a price; never reserved, never leaves the list; each giver has
  their own pledge (slider or typed amount) that they may change or take back, without changing the range or anybody
  else's amount; withdrawn money gifts go away with their last pledge. Pledges count in the giver's budget and are
  rescaled with a currency change.
- **Claimed gifts hidden by default**: members see free gifts and, apart, the ones they give ("You give"); the new
  admin switch *show the claimed section* brings back "Already claimed".
- Creating a gift requires confirming that **asking does not guarantee getting it**.
- **Extra gifts** may be for a member (shown by their current name, never told) or anybody else; they join that
  member's row in the budget.
- Gifts and e-mails refer to people by their names, never by username.

### Accessibility
- Fields carry `aria-required`, `aria-invalid` and `aria-describedby` (hint and error), errors are polite live
  regions, `autocomplete`/`inputmode` on names, e-mail, phone, codes and birthdays; new steps focus their heading;
  locked buttons stay focusable and explain what is missing; helper file inputs are hidden from assistive technology.

## 8.0.0 — 2026-11-25

**New deployment line: no upgrade from 7.x.** Deploy on empty volumes.

### Deployment
- **Three services**: db, app and **sentinel** (the app image with `ROLE=sentinel`; publishes nothing).
- **Secrets generate themselves**: `JWT_SECRET`, `PASSWORD_PEPPER`, `SETTINGS_KEY` and `POSTGRES_PASSWORD` left empty
  are created once (by the first container that needs them) in the `secrets` volume, owned by the service user,
  mode 0400. A value in `.env` always wins. `SETTINGS_KEY` is no longer derived from `JWT_SECRET`. `init-env.sh` removed;
  `ADMIN_USERNAME` and `ADMIN_PASSWORD` are the only required values (the admin password has no rules).
- **`ENVIRONMENT`**: `production` (default, any capitalisation) compiles and runs the server; any other value builds
  an image with the sources and runs `nuxt dev`. A mismatch between the image and `.env` stops with a clear message.
  `yarn start` does the same natively; `scripts/generate-secrets.sh` fills the secrets of a native env file.
- Documentation never asks to change AppArmor, cgroups, nesting or keyctl on the host; `deleteme.md` is a short guide
  for an Alpine LXC that already runs Docker. Seven hardware tiers updated for the three services.

### Monitoring
- The app pings its database every minute. An outage is e-mailed with its **own budget** (24 a day, one an hour),
  without the database (mail settings and admin address cached on disk), and is no longer part of the problem
  digest; once the database is back it is written to *Administration → System*.
- The sentinel copies the mail settings from the database (following every change), and checks the database, the API
  (`/api/v1/health/live`) and the home page through **every route** (internal address, `APP_URL`, each concrete host
  in `ALLOWED_HOSTS`): the API or the pages are down only when no route answers. Each check has its own budget and it
  only mails 30 minutes after setup finished (`setup_completed_at`, written by the first complete start-up).

### Gifts and privacy
- By default **nobody knows whether they will get something, nor who gives it**: owners no longer see which of their
  gifts are claimed. Admin switches *owners see claims* and *owners see givers* (both off); *allow reveal* is now off
  by default too.
- An **"Already claimed" section** at the bottom of each list and of *Explore* for everybody but the owner (and for the
  owner only when allowed).
- A claimed gift cannot be deleted until it is released: removing it **withdraws** it (gone from the owner's list,
  the claimer is told and sees "removed from their list"); releasing it deletes it (database trigger, photo cleaned by
  the cleanup job). Edits to a claimed gift tell the claimer; when owners may see claims, claimed gifts stay locked.
- **Reminders to add options** before the event date: stages (25/20/15/10/7/5 days, minimums 8/8/7/7/5/4 by
  default; the 25-day minimum hidden from members) with a bell notification, one-time modals ("few options",
  "consequences", "may not make it") and a persistent warning. A personal "most gift options I want" cancels every
  stage asking for that many or more. Everything editable in *Administration → Settings*.

### Accounts
- Usernames accept digits: `[0-9a-z_.-]`, starting and ending with a letter or digit.
- Sign-up: photo, names, username and password required, phone **recommended**; then a translated **"More details"**
  step with the optional data. Everything stays in the browser until the final request; the username is checked
  0.3 s after the last keystroke (one username per request, only with the step-2 ticket).
- Admin switches: allow sign-up, **confirm the e-mail with a code**, **require approval** (all on by default).
  The verification time of the e-mail is now stored.
- Header: the photo opens the profile; a gear opens *My list*, *Install the app*, the languages and *Sign out*.
- QR **scanning** removed (QR codes to share lists stay); `jsqr` dropped.

### Interface
- 26 Lottie icons for buttons and navigation (still until tapped, then they play once).
- Localized link-preview banners (`og-es.jpg`, `og-en.jpg`, 1200×630) with absolute URLs, `og:url`,
  `og:image:secure_url` and image alt texts.

### Database review
- Currency conversion: takes the lock, blocks writes to the amount tables, **then** reads the current currency from
  the database (not from a cache), so two changes can never convert twice; gifts **without a price keep none**
  (`GREATEST/LEAST` used to turn NULL into 1); the settings cache is cleared after commit.
- Every INSERT lists the NOT NULL columns without defaults, every ON CONFLICT target is a unique key, and all 199
  statements of the app PREPARE against the schema (scripted check).

### Dependencies
- Removed unused `aws4fetch`, `jsqr`, `@vite-pwa/nuxt`, `@nuxt/test-utils`, `@vue/test-utils`, `happy-dom` and
  `@types/nodemailer` (Nodemailer 10 ships its own types). Nodemailer range fixed to `^10.6.0`. The Docker build
  prints the production audit; libvips' TIFF, VIPS and SVG decoders are blocked.

## 7.0.0 — 2026-11-25

**New deployment line: no upgrade from 6.x.** Deploy on empty volumes.

### Architecture (back to the minimum)
- **Two services**: the app and PostgreSQL. Removed the nginx container and Garage S3: photos and e-mail copies live in
  a `files` volume (atomic writes), site files are served from memory at `/site/`, photos at `/media/`, e-mail copies
  at `/mail/`. No CDN, no replicas, no load balancer, no database backups.
- The app resolves client IP, scheme and host **through any number of trusted proxies on any networks**
  (`TRUSTED_PROXIES`: IPs, CIDRs, `loopback`, `private`; walked from the right). Several public hosts
  (`ALLOWED_HOSTS`). Request bodies limited by the app.
- Every tunable number moved to `shared/config/` (limits, passwords, alerts, storage, HTTP, media, `tuning.ts`).

### Phones, Safari and PWAs
- Form fields are never under 16 px: iOS no longer zooms into a field and leaves the page wider than the screen (the
  "site does not fit" bug). `maximum-scale=1` on Apple devices only (pinch-zoom still works).
- `overflow-x: clip` on `html` and `body`; flex children may shrink; buttons wrap; modals fit the **visible** viewport
  (`visualViewport`, keyboard and toolbars excluded) with safe-area insets; the photo cropper never pushes its controls
  under the toolbar. Tested shapes: 320×568, 360×740, 740×360.
- Modals open over a darker, more blurred layer; menus and sub-menus are blurred glass.

### Passwords
- Per class: required, minimum (>0), at least 2 different, **not all together**, **told upfront or only when broken**.
  Length 12–15 by default. One checkbox per allowed symbol (space and `&` included). Contradictions refused; dependent
  options greyed out. Members read one combined line per class.
- Strength bar: master switch, λ slider (default 0.05), per-heuristic switch + weight slider (zxcvbn 1, zxcvbn-ts 0.5,
  TAI 0.5, chaisser 0.2, naive entropy off). No heuristic → no bar.
- Lists: master switch on; Have I Been Pwned on; the 1M most common off; own `.txt` list off until uploaded. Messages:
  "leaked n times", else "among the most used", else "too common".
- Rules apply only when a password is created: stored passwords always sign in.

### Admin and data
- The admin chooses which fields gift requests and new accounts require (names, username and password always). The
  database keeps optional columns nullable; views show placeholders ("Untitled gift", "No price").
- Accounts have **given name(s)** and **family name(s)**.
- Splits invite registered people by photo and name; e-mail addresses never reach the browser.
- Stores, sizes, phone and address follow the **site's** locale (`.env`), not each viewer's.
- PATCH everywhere a form edits a record: only changed fields travel (policy, site settings, gifts).
- Alerts: one digest e-mail with each problem in big plain words, its count, the first 5 timestamps and the technical
  detail with a mini log; at most 1 per hour and 24 per day; only after 1 hour of uptime and with SMTP set up; queue
  capped and emptied once sent; disks at ≥ 90 % count as a problem. The full problem log stays in Admin → System.

### Photos and media
- Photos fit inside 4096×4096 (never cropped or deformed, not enlarged by default). Tap a photo → viewer with pinch,
  Ctrl/⌘ + wheel, drag, wheel / Shift + wheel, double tap and keyboard.
- Camera blocked: one short sentence on how to allow it on iOS, Android or desktop.

### Look and feel
- Generic wording for any group (not only a family); no personal domains or accounts in the code; `.com` examples.
- Fewer emojis (218 removed from labels); Lottie animations in empty states, photo placeholders and the greeting;
  twinkling Christmas lights under the header (still with reduced motion).

## 6.0.0 — 2026-11-25

**New deployment line: no upgrade from 5.x.** One migration (`001_init.sql`) builds the whole schema; deploy on empty
volumes. Everything visible to users and the admin works as in 5.1 unless listed below.

### Fixes
- **Duplicated emojis** in the admin navigation ("🔐 🔐 Passwords"): icons now come from one place
  (`composables/navigation.ts`); labels carry no emoji.
- **Password / session state not updating at once** (after changing the password one had to go home and sign in
  again): sign-in applies the new session immediately; any e-mail or password change, sign-out or account deletion
  reloads to `/auth?notice=…`, so no stale state survives.
- **Sign-in lock**: 5 failures lock the account for **30 seconds** (was 15 minutes); the form counts down.
- `@chaisser/password-strength` weight halved (0.4 → 0.2).

### Passwords
- **Composition rules with quantities**, per class (uppercase, lowercase, digits, symbols): on/off, **minimum count**,
  **may sit together** and **at least two different**; minimum length; edges, uppercase start, accepted characters,
  not the e-mail. Members read the **simplest equivalent list** (0 hides a rule; 1 drops "apart"/"different"; "N
  together with ≥ 2 different" is one line; "2 apart and different" is one line; length hidden when the class minimums
  already force it). Technical checks appear only when they fail; an unsupported character is named, the accepted set is
  never listed.
- Admin → Passwords: rule editor with a **live preview** of what members will read; **custom dictionary** uploaded as a
  `.txt` (one password per line, blocking).
- The password generator follows the configured rules.

### Locales
- Five locales: **es_CL, es_ES, es_MX, en_GB, en_US**. Each regional variant now has its own vocabulary (Spain:
  móvil/ordenador/camiseta; Mexico: celular/computadora/playera; US spelling and words) on top of its language.
- One registry (`shared/i18n/locale-codes.ts`): TypeScript lists every place a new locale must be completed; the
  database checks only the `xx_YY` / `xx` format. Dictionaries split per section and language. See
  [LOCALES.md](LOCALES.md).

### Interface
- More room on phones: smaller side margins, card padding, buttons, inputs and headers (one more step under 380 px).
- Every page renders on the server with its data; load failures survive hydration as typed errors; the clock, locale,
  time zone, theme and display preferences come from the server payload (no hydration mismatches).
- English routes everywhere: `/explore`, `/reservations`, `/finances`, `/settings`, `/members/<publicId>`,
  `/admin/users`, `/admin/passwords`… (no redirects from the old Spanish paths).

### Reliability
- Internal retries before any error reaches a person (database, object store, mail, Pwned Passwords, client GETs).
- Problems the app cannot solve are **e-mailed to the admin** (short summary + technical detail, at most once per
  `ALERT_EMAIL_INTERVAL_MINUTES` for the same problem) and listed in **Admin → System → Alerts**.

### Code
- Full restructure: `server/modules/<domain>/{repository,service,mapper}`, thin API handlers, typed client services per
  domain, composables as controllers, small view components; contracts in `shared/contracts`.
- Rules enforced by ESLint and review: no single-letter identifiers, verb-named functions, no `any`, one return value
  per function, commands vs queries, files ≤ 200 lines (dictionaries exempt), no trainwrecks, English everywhere but the
  dictionaries. Dead code (push devices, Secret Santa leftovers, the v4 dictionaries, French) removed.

### Deployment
- DEPLOY.md: every proxy topology (none, one local, one remote, a **chain of proxies** down to an LXC with Docker,
  tunnels, native) with working Caddy/nginx snippets, and guidance for hosts with abundant hardware.
- `TRUSTED_PROXIES` documented for chains and for Docker's bridge inside LXC; `ALERT_EMAIL_INTERVAL_MINUTES` added to
  `.env.example`.

## 5.1.0 — 2026-11-24

Same deployment line as 5.0 (migration `002_private_usernames.sql` is applied on start). The deployment ID changes,
so everybody signs in again once.

### Fixes
- **Proxy crash loop** (`mkdir: can't create directory '/tmp/nginx/conf': Permission denied`): the image creates
  `/tmp/nginx` owned by the unprivileged `nginx` user, so the container keeps running without root and without
  relaxing any permission elsewhere.
- **Sign-in with "@usuario"** failed (the UI showed usernames with `@`, five failures locked the account for 15
  min): a leading `@` is ignored, and usernames are no longer shown with `@` anywhere.
- **Approving from the e-mail**: when the admin is already signed in on that browser the tap applies immediately
  (link scanners have no session, so they still cannot approve); otherwise the page explains it takes one more tap.
  Clear "approved/rejected <name>" result; the panel's account list refreshes by itself when you come back to it.

### Private usernames
- The username is known only to its owner and the admin. Every account gets a random, immutable **public id**
  (12 hex): lists live at `/me/<publicId>`, photos at `/cdn/<publicId>/…`, the API takes `/users/<publicId>`. Names
  fall back to `#ABC123` (from the public id) instead of `@username`. Split invitations: pick family members from a
  list or type an e-mail; usernames are not accepted as invitees.

### Sign-in pages and sessions
- `/auth` (sign in) and `/auth/create` (create / request an account); the old `/auth/login` and `/auth/register`
  answer 301 keeping the query (e-mailed links keep working).
- "Request an account" has its own high-contrast style (dark ink in light mode, light grey in dark mode) next to the
  red "Sign in".
- The session JWT carries informational claims: `role`, `roles`, `perms`, `pid`, `lang`, `rem`, `amr`,
  `auth_time`, `ver`, `jti` (= session id) and `act` while impersonating. Authorisation still re-reads the database.

### Passwords
- **New rules** (members): 12–255 characters (255 only mentioned when exceeded); two different uppercase letters,
  lowercase letters, digits and symbols, each pair in separate groups; does not start or end with a symbol and does
  not start with an uppercase letter; accepted symbols ``!@#$%^&*()_+-=[]{};:'",.<>/?|`` and the space; not the
  account's e-mail (only mentioned when typed).
- **Strength**: five heuristics, each calibrated to 0–100 and combined with a **soft minimum**
  (λ = `PASSWORD_SOFTMIN_LAMBDA`, 0.035), mapped linearly to 7 categories (*Extremely weak* … *Extremely secure*);
  *Medium security* is the default minimum. In the browser every heuristic runs in its own Web Worker, loaded only
  where a new password is chosen and re-evaluated at most once per second, with a colour bar. The server evaluates
  again with the stored policy; a technical failure is *incomplete* (never *secure*).
- **Blocking dictionaries** (off by default): the 1 M most common passwords (downloaded at build time) and Pwned
  Passwords through a k-anonymity proxy; a match is *Extremely weak* with the reason.
- **Administration → Passwords**: minimum category, active rules, λ, weights (0 = off), dictionaries, and a tester
  with every heuristic's score in the browser and on the server. Stored in the database; `.env` gives the starting
  values; "back to .env" forgets the saved policy.
- The admin's own password: any password of at least one character is accepted automatically; the profile tab warns
  about every rule and strength check it breaks.
- Sign-in only checks technical limits, so passwords chosen under the 5.0 policy keep working.
- Removed the 12 k common-password list and `scripts/update-passwords.mjs` (replaced by
  `scripts/fetch-password-dictionary.mjs`).

### Dependencies
- Added `@zxcvbn-ts/core` 3 and the `common`, `en`, `es-es`, `pt-br`, `fr` language packs, `zxcvbn-ts`,
  `@chaisser/password-strength`, `fast-password-entropy`, `tai-password-strength`. `yarn.lock` must be refreshed
  with `yarn install` (see DEPLOY.md); the Docker build tolerates an outdated lock with a warning.

## 5.0.0 — 2026-11-24

A new deployment line: no backward compatibility with v4 (fresh database, fresh install).

### Simpler stack
- Four pieces only: **proxy** (nginx) → **app** (Nuxt, one process) → **db** (PostgreSQL) + **s3** (Garage).
  Removed: web/api/worker/replicator/logger/autoheal roles, replicas, PgBouncer, backup database, replication and
  snapshots, S3 mirror and `/cdn2`, watchdog, backup script.
- **No resource limits anywhere** (CPU, memory, pids, storage, CPU pinning, ulimits, tmpfs sizes, nginx worker count
  from cgroups, systemd quotas and sandboxing): they failed in LXC, nested containers and hosts without special
  permissions. PostgreSQL defaults start on any host and use `dynamic_shared_memory_type = mmap`.
- Each piece can run on its own machine with its own method (`APP_UPSTREAM`, `POSTGRES_HOST`, `S3_ENDPOINT`,
  `GARAGE_ADMIN_URL`, optional published ports); deployment guide for VMs, LXC, nested containers, Debian/Ubuntu and
  Alpine, with hardware tiers from "absolute minimum" to "overkill".
- One consolidated migration (`001_init.sql`); settings are only stored when the admin changes them (a missing
  setting is the `.env` default); no seeded categories.
- The rolling log file and the `/logs` download live in the app.

### New
- **Deployment ID**: UUID from the code hash + database schema hash + database seed. Stable across restarts, domains
  and IPs. When it changes, sessions and e-mailed links are invalidated, service-worker caches are namespaced and
  dropped, and browsers clear the site's storage and reload. Shown in Admin → System.
- **Approve/reject from the e-mail without entering the site**: `/r/<token>` is a small standalone page with one
  confirm button (opening it changes nothing, so mail scanners cannot approve anybody); after confirming it says
  "done, you can close this tab".
- **Admin-only weak passwords**: the admin may use any password, even `123`, after a warning that lists every rule it
  breaks; members' passwords (also when set by the admin) always follow the rules.
- **401 page** with "Back to home" for private pages without a session and for pages of another kind of account.
- **Remember me**: with the box ticked the session lasts `REMEMBER_DAYS` and "Sign in" goes straight to the person's
  page until they sign out; without it, a browser-session cookie limited to `SESSION_HOURS`.
- **Install on iPhone/iPad**: install entry in the drawer and account menu, plus a dismissible hint with the steps.

### Interface
- Header rebuilt: sections inline only on wide screens and never wrapping; side **drawer** for everything else on
  tablets and phones; slim bottom bar with "More" on phones; menus open as overlays (fade/scale) so the bar never
  changes size; smooth drawer and collapsible transitions.
- Phones: tighter margins, paddings, headings, buttons and banners; two-column gift grid.
- Lottie animations ≈ 30 % slower; splash veil more opaque and more blurred.

### Fixes (errors reported on v4)
- cgroup `pids.max` / `memory.max` / CPU range errors — limits removed.
- `settings.value` NOT NULL violation when a setting is `null` — nullable, missing = default.
- `NUXT_E1001` (composables after `await` in the bootstrap plugin) — resolved synchronously first.
- `Peer authentication failed for user "postgres"` — the health check runs as the postgres OS user.
- PgBouncer `unknown user/group pgbouncer` — PgBouncer removed.
- Vite PWA `injectManifest` / TypeScript service worker errors — module removed; the server generates `/sw.js`.
- `MAIL_TRANSPORTS is not defined`, `A11Y_COOKIE is not defined` — every shared symbol imported explicitly.
- Deadlock between `changelog_attach_all` and `pg_dump`, `schema_migrations` missing on the backup — replication removed.
- Firefox CSP "Missing 'unsafe-eval'" — zod in `jitless` mode (no `unsafe-eval` added).
- "Glyph bbox was incorrect" for *Mountains of Christmas* — bounding boxes recalculated.

## 4.0.0 — 2026-11-23

### Architecture and resilience
- One image, several roles (`APP_ROLES`): `web` (SSR), `api` (API + CDN), `worker` (migrations, jobs, S3 mirror),
  `replicator` (backup database), `logger` (central log), `autoheal` (optional). `WEB_REPLICAS` / `API_REPLICAS`.
- nginx: upstreams re-resolved through Docker's DNS, `proxy_next_upstream` retries, bilingual "system unstable" page,
  `/logs/` with its own rate limit.
- **DB API**: PgBouncer (transaction pooling) with priority CPU weight, reserved memory and a low OOM score.
- **Clone API**: row triggers capture every change into `_changelog`; every 10 s the replicator applies finished
  transactions to the backup in commit order, verifies checksums, pauses and e-mails the admin on any error or
  inconsistency. Admin commands: pause, resume, verify, re-clone backup, total rollback, snapshot, load snapshot.
- Read-only failover to the backup database while the main one is down; "system unstable" banner.
- Two Garage stores: every upload written to both, `/cdn2` fallback, reconciliation, `_trash/` with expiry.
- Central rolling log: `lista.log` 16 MiB → oldest 8 MiB compressed into timestamped `tar.gz`, 32 kept; levels from
  `.env`; HTTP downloads with basic auth against the admin's current credentials.
- In-process watchdog, health checks on every service, optional autoheal profile, priority resources.
- Shared rate limits in PostgreSQL (works across replicas).

### Gifts, splits and money
- Multi-invitee splits (up to 6) with percentage sliders and live amounts per person; never above 100 % (browser +
  database); 1–12-day expiry, never after 26 December; answer by e-mail or in the app; adjust my share later.
- Giver anonymity: never revealed unless the giver opts in (toggle off by default + confirmation dialog with a
  countdown); the admin can disable revealing site-wide.
- Budget per recipient and per stage; personal finances (starting balance, income, expenses, monthly and category
  charts; the balance may go negative).
- Blocking releases reservations (participants told), hides the person's gifts and removes them from budgets;
  unblocking restores them and re-takes unclaimed reservations. Deletion cascades in a safe order.
- Photo capture and crop before upload (save / retake / cancel) with stored metadata; session-signed photo URLs.

### Accounts and administration
- The admin creates accounts directly (only username + password required); accounts without e-mail; the admin edits
  any field except the username (password only for accounts without e-mail).
- Every e-mail or password change signs the person out on every device.
- Admin password: current / new / confirm; the admin alone may keep a password outside the policy (explicit
  confirmation); the same credentials open the logs page.
- New **System** page: databases, stores, replication, events, commands, snapshots, logs.
- In-app notifications (bell).

### Interface
- Glazed glassmorphism, Lottie animations (own SVG player), two-phase splash (grow → loading loop → ≤ 0.5 s exit →
  1 s un-blur), flip-clock countdown, page and menu transitions, micro-interactions.
- Display & accessibility preferences per device (motion auto/on/reduced/off, text size, contrast, reading font,
  spacing, glass off), rendered on the server without flashes.
- Typography and layout from iPhone SE / 13 mini and low-resolution Android to 4K.
- PWA: install card only when not installed, per-platform instructions (iOS, iPadOS, Android, Windows, macOS, Linux),
  service worker with per-file MD5 revisions and background replacement of changed site assets.
- Icons: `/favicon.svg`, `/favicon.ico`, `/favicon.png`, Windows tiles, extra Apple sizes.

### Site, SEO and mail
- `SITE_NAME_ES/EN`, `SITE_DESCRIPTION_ES/EN`; `SITE_INDEXABLE` (private by default; full SEO with sitemap
  alternates, `ai.txt`, `llms.txt`, `llms-full.txt`); `humans.txt`; About page.
- "View this e-mail in your browser" link only when a base URL is configured; HTML copy on the CDN with expiry.
- `DEFAULT_LANGUAGE` alongside `DEFAULT_LOCALE`.

### Deployment, docs and code
- `DEPLOY.md` (Docker Compose, directly on the system, Debian systemd, Alpine OpenRC, port map, resources, updating,
  restore paths), `docs/OPERATIONS.md`, `deploy/` (nginx, PostgreSQL, PgBouncer, Garage, systemd, OpenRC).
- Code comments, documentation, test names and log messages in English; MIT license; author metadata.
- Tests: 87 unit, 75 integration, 10 Selenium journeys, a PostgreSQL scenario test (`yarn test:db`).

## 3.0.0
- Separate admin panel; the admin is not a member (API + database triggers); impersonation.
- Admin e-mail on new requests with Approve / Reject / Go to the site; site assets on the CDN (`/cdn/_site/`) used by
  e-mails and icons.
- i18n: typed dictionaries (es_CL, en_GB), regional formats (es_CL, es_ES, es_MX, en_US, en_GB) without `Intl`,
  🌐 language switch with flags.
- Site currency with conversion of every amount; mail server, notifications and maintenance mode managed in the panel.
- Password change confirmed by e-mail; e-mail change confirmed on both addresses.
- nginx reverse proxy as the only published port; `TRUSTED_PROXIES`, `ALLOWED_HOSTS`, CORS; air-gapped export/import.
- SSR + SPA without hydration mismatches; Tailwind CSS v4.

## 2.0.0
- Glassmorphism redesign; split gifts by e-mail (accept/reject); SMTP confirmations; PWA for desktop and mobile;
  security hardening.

## 1.0.0
- Nuxt + PostgreSQL + Garage S3 on Docker Compose; JWT + bcrypt; sign-up with code and admin approval; e-mails;
  gifts with photos; exclusive reservations; QR codes; PWA; theme; bots blocked; unit, integration and Selenium tests.
