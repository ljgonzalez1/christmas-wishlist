# Roadmap — Lista Navideña

Status: ✅ done · 🟡 needs verification on a machine with network · ⬜ pending. Current state:
[STATUS.md](STATUS.md); history: [CHANGELOG.md](CHANGELOG.md).

## Phase 0 — v1 ✅
Nuxt + PostgreSQL + Garage S3 on Docker Compose, JWT/bcrypt, sign-up with code, admin approval, e-mails, gifts with
photos, exclusive reservations, QR, PWA, theme, bots blocked, tests, README.

## Phase 1 — v2 ✅
Glassmorphism redesign, split gifts by e-mail, SMTP confirmations, desktop/mobile PWA, security hardening.

## Phase 2 — v3 ✅
Separate admin panel, typed i18n and regional formats, site currency, mail/maintenance in the panel, nginx as the only
public port, air-gapped deployment, SSR without hydration mismatches, Tailwind v4.

## Phase 3 — v4 ✅ (replaced by v5)
Splits with sliders, giver reveal opt-in, budgets and finances, accounts by the admin, accounts without e-mail,
Lottie + splash + flip clock, accessibility preferences, PWA install card, site identity and SEO switch, rolling log.
Its replicated/self-healing infrastructure was removed in v5.

## Phase 4 — v5 ✅ code complete · 🟡 build and suites to run with network

| # | Milestone | Status |
|---|---|---|
| 4.1 | Four-piece stack (proxy, app, db, s3), no limits, separate-machine support | ✅ |
| 4.2 | Every reported v4 error removed at its cause | ✅ · 🟡 confirm on the real build |
| 4.3 | Deployment ID (code + schema + database seed) invalidating sessions, links and caches | ✅ |
| 4.4 | Approve/reject from the e-mail without entering the site | ✅ |
| 4.5 | Admin-only weak passwords with the list of skipped rules | ✅ |
| 4.6 | 401 page, remember-me flow | ✅ |
| 4.7 | Responsive header, drawer, bottom bar, overlay menus, mobile density, iOS install | ✅ · 🟡 check on devices |
| 4.8 | `.env.example` with simple + advanced examples; DEPLOY.md with hardware tiers | ✅ |

## Phase 5 — v5.1 ✅ code complete · 🟡 `yarn install` (new dependencies) and suites to run with network

| # | Milestone | Status |
|---|---|---|
| 5.1 | Proxy runs unprivileged with a writable `/tmp/nginx` (crash loop fixed) | ✅ |
| 5.2 | Private usernames: public ids in URLs/photos, no `@` anywhere, family picker for split invitations | ✅ |
| 5.3 | `/auth` and `/auth/create`; contrasting "Request an account"; richer (informational) JWT claims | ✅ |
| 5.4 | One-tap approval from the e-mail when the admin is signed in; self-refreshing account list | ✅ |
| 5.5 | New password rules; soft-minimum strength from 5 heuristics in Web Workers; 7 categories; optional 1M + Pwned dictionaries; server-side re-evaluation | ✅ · 🟡 libraries to install and calibrate on the real build |
| 5.6 | Admin → Passwords (policy + tester); admin's own password accepted automatically with warnings | ✅ |

## Phase 6 — v6 ✅ code complete · 🟡 build and suites to run with network

| # | Milestone | Status |
|---|---|---|
| 6.1 | Full restructure: modules (repository/service/mapper), typed client services, composables as controllers, small views | ✅ |
| 6.2 | Code rules (names, verbs, no `any`, CQS, ≤ 200 lines, no trainwrecks, English) enforced by ESLint + review | ✅ |
| 6.3 | One fresh migration, logical tables, format-only locale checks | ✅ (PostgreSQL 16 scenario) · 🟡 17 in the image |
| 6.4 | Internal retries; unsolvable problems e-mailed to the admin and listed in Admin → System | ✅ · 🟡 run against a real SMTP |
| 6.5 | Password rules with quantities, simplified member view, live admin preview, `.txt` custom dictionary | ✅ |
| 6.6 | 30-second lock after 5 failures; immediate session/credential state; no duplicated emojis | ✅ · 🟡 integration suite |
| 6.7 | Five locales with regional vocabulary; modular locale registry | ✅ |
| 6.8 | SSR-first pages, no hydration mismatches; more room on phones | ✅ · 🟡 Selenium suite and real devices |
| 6.9 | Docs for every proxy topology, hardware guidance, `deleteme.md` for the owner's LXC | ✅ |

## Phase 7 — v7 ✅ code complete · 🟡 build, suites and real devices to run

| # | Milestone | Status |
|---|---|---|
| 7.1 | Two services (app + PostgreSQL), files on a volume, proxy chains and several hosts in the app | ✅ · 🟡 stack |
| 7.2 | Phones/Safari/PWA: no zoom on focus, no overflow, modals in the visible viewport, blurred layers | ✅ · 🟡 real devices |
| 7.3 | Password policy with switches, sliders, symbols, visibility, heuristics and lists | ✅ |
| 7.4 | Configurable required fields (gifts, accounts) with fallbacks; given and family names | ✅ |
| 7.5 | PATCH with change sets; split by member; site-locale data; photo viewer with zoom; camera help | ✅ |
| 7.6 | Alert digest e-mails with limits, grace period and rolling queue; problem log; disk ≥ 90 % | ✅ · 🟡 real SMTP |
| 7.7 | Values in `shared/config/`; fewer emojis, more Lottie; generic wording; no personal data | ✅ |

## Phase 8 — v8 ✅ code complete · 🟡 build, suites and real devices to run

| # | Milestone | Status |
|---|---|---|
| 8.1 | Three services (db, app, sentinel); secrets generated into a volume; `ENVIRONMENT` production/development | ✅ · 🟡 stack |
| 8.2 | Outage watches with their own e-mail budgets (app → db; sentinel → db, API, pages through every route) | ✅ · 🟡 real SMTP |
| 8.3 | Claim privacy (owners see nothing by default), "Already claimed" section, withdrawal until released | ✅ |
| 8.4 | Reminder stages with admin editor and personal maximum | ✅ · 🟡 real devices |
| 8.5 | Sign-up in 4 steps (photo required, phone recommended, details step, live username check); approval and code switches | ✅ |
| 8.6 | Usernames with digits; header photo/gear; QR scanning removed; Lottie button icons; link-preview banners | ✅ |
| 8.7 | Database transaction review (currency conversion order and NULL prices, scripted INSERT/ON CONFLICT/PREPARE checks) | ✅ |
| 8.8 | Dependency review (unused packages removed, ranges at patched versions, audit in build and CI) | ✅ · 🟡 lock refresh |
| 8.9 | Docs without host AppArmor/cgroup changes; `deleteme.md` for an Alpine LXC with Docker | ✅ |

## Phase 9 — v9 ✅ code complete · 🟡 build, suites and real devices to run

| # | Milestone | Status |
|---|---|---|
| 9.1 | Sign-up as an animated step flow with progress dots, 6-digit code boxes, confirmation and error dialogs | ✅ · 🟡 real devices |
| 9.2 | Admin-configurable required fields for family names, photo, phone, birthday, likes, sizes, address | ✅ |
| 9.3 | E-mail pictures embedded (CID) with styled fallbacks; rich request e-mail; one-click approve/reject | ✅ · 🟡 real SMTP/SMTP2GO |
| 9.4 | Money gifts with per-giver pledges; claimed section hidden by default; no-guarantee acknowledgement | ✅ |
| 9.5 | Extra gifts for members or third parties | ✅ |
| 9.6 | Accessibility pass over fields (required, invalid, described-by, live errors, focus on new steps) | ✅ · 🟡 screen readers |

## Phase 10 — v10 ✅ code complete · 🟡 build, stack, suites and real devices to run

| # | Milestone | Status |
|---|---|---|
| 10.1 | First-run setup in the browser (code, region, languages, keys, database, admin, addresses, API, photos, mail + test, proxies, CORS, paths, access) replacing the site settings of `.env` | ✅ · 🟡 end-to-end in a browser |
| 10.2 | Keys volume (generated keys, setup code, `bootstrap.json`); `.env` reduced to process tuning | ✅ · 🟡 Docker |
| 10.3 | Any addresses per part, public API/photo paths mapped onto `/api` and `/cdn`, per-part trusted proxies, automatic/custom/any CORS, cookie domain | ✅ · 🟡 h3 handler wrapping, real proxies |
| 10.4 | S3 storage (own SigV4 signer) with Garage bundled, or a folder | ✅ · 🟡 Garage, AWS, R2, MinIO |
| 10.5 | Client API fallback across several API addresses (random order per tab, no write resent) | ✅ (unit) · 🟡 browsers |
| 10.6 | Administration → Infrastructure; registration open / on request / admin only; releasing switch; session length 1–60 days | ✅ |
| 10.7 | Members' path template (`/me/${USERNAME}/` by default) bound to the session | ✅ · 🟡 SSR and navigation |
| 10.8 | 24-hour Christmas celebration, then the next year's countdown; season rollover discarding claimed gifts and pledged money | ✅ (unit + database) |
| 10.9 | Hardware tiers from absolutely minimal to exaggerated (Ubuntu headless + Docker) | ✅ |

## Phase 11 — v11 ✅ code complete · 🟡 build, stack, suites and real devices to run

| # | Milestone | Status |
|---|---|---|
| 11.1 | Default avatar and gift pictures | ✅ · 🟡 browsers |
| 11.2 | Sanitising at eight steps (typing, sending, receipt, processing, query, database, answer, arrival) | ✅ (unit + database) · 🟡 browsers |
| 11.3 | CSP and CORP from the network settings; re-authentication for infrastructure; setup code deleted; Trojan Source guard | ✅ (unit) · 🟡 browsers |
| 11.4 | Shared layout, form and picture building blocks; shared save logic; dead code removed | ✅ |
| 11.5 | Coverage, temporary-stack integration and smoke test scripts | ✅ written · 🟡 to run with Docker and network |

## Phase 12 — v12 ✅ code complete · 🟡 build, stack, suites and real devices to run

| # | Milestone | Status |
|---|---|---|
| 12.1 | Message 16 re-audited point by point (checklist in STATUS.md) | ✅ |
| 12.2 | Docker note on every setup screen; random new database password | ✅ |
| 12.3 | Site keys in the panel: fingerprints, replace the signing and settings keys (re-encryption), pepper explained | ✅ (unit) · 🟡 stack |

## Phase 13 — v13 ✅ built, tested in browsers and on PostgreSQL · 🟡 real devices

| # | Milestone | Status |
|---|---|---|
| 13.1 | New release line: single `001_init`, checksum guard, migration check, upgrade test | ✅ |
| 13.2 | Passkeys, iCloud Keychain rules, "remember me on this device", first sign-in to the profile | ✅ (unit + integration) |
| 13.3 | Forms: required/optional marks, symbols and engines saved, optional link, any setup admin password | ✅ |
| 13.4 | Camera on any device, default WebP avatar, no iPhone zoom or overflow, blur, lights, FA icons | ✅ · 🟡 real phones |
| 13.5 | PWA: offline reading, connection bar, retries, warm-up, Web Push (VAPID) | ✅ (Chrome, local push receiver) · 🟡 real push services |
| 13.6 | QR removed; budget marker; locale-first setup | ✅ |

## Phase 14 — v14 ✅ built, tested in browsers and on PostgreSQL · 🟡 real devices and the real network

| # | Milestone | Status |
|---|---|---|
| 14.1 | New release line (13.x refused with a clear reason); legends never squeezed (no grid fieldsets) | ✅ Chrome, WebKit, Firefox |
| 14.2 | Gift cards; field modes per kind; amount limits tolerant to later changes; fixed pictures | ✅ (unit, database, API, browsers) |
| 14.3 | Quantities: units per giver, some or all, toggle off/on (15-step case) | ✅ (unit + database scenario + API) |
| 14.4 | Money once per giver; admin table of who gives whose money | ✅ |
| 14.5 | Offline/slow/unstable notices, read-only device copies, maintenance banner without database requests | ✅ Chrome (offline + maintenance flows) · 🟡 real phones |
| 14.6 | Address ranges and path entries in origins; dedicated hosts at the root; image variables; LAN ports | ✅ (unit, compose config) · 🟡 the family's network |

## Phase 15 — v15 ✅ built, tested in browsers, on PostgreSQL and on Docker · 🟡 real devices and the real network

| # | Milestone | Status |
|---|---|---|
| 15.1 | New release line (14.x refused); photos stored by account id; the admin may change its username | ✅ (unit, database, API) |
| 15.2 | Groups of options: form choice, one multiplier per group, mosaic card, choose window (one / some / all together) | ✅ (unit, database scenario, API, Chrome, WebKit, Firefox) |
| 15.3 | Currency conversion covers held gift-card amounts; round trip tested | ✅ (integration) |
| 15.4 | Connection check asks every API address; unreachable addresses skipped (false "offline" on `api.*` hosts) | ✅ (unit, Chrome on split hosts) · 🟡 the family's network |
| 15.5 | Mail: own Message-ID shown as a Gmail search, RFC 2392 Content-IDs | ✅ (SMTP sink) · 🟡 addy.io → Gmail |

## Phase 16 — v16 ✅ built, tested in browsers, on PostgreSQL and on Docker · 🟡 real devices

| # | Milestone | Status |
|---|---|---|
| 16.1 | New release line (15.x refused); gift card form: category per admin, link required by default, Paste on iPhone/iPad, no picture box for money and gift cards | ✅ (unit, database, API, WebKit) · 🟡 real iPhone paste |
| 16.2 | Money and gift card pictures drawn by the server from the new SVGs (words as outlines, WebP with transparency) | ✅ (unit, Docker) |
| 16.3 | Gift cards in their company's look: safe visit, captcha check, logo with real transparency, colors, name, per-part fallbacks, red ribbon on yellow | ✅ (unit with fixtures and blocked addresses; real shops' sites read from here) |
| 16.4 | Background job one gift at a time, picture swapped in file store and database, admin switch, lists refresh by themselves | ✅ (API on a local server and on Docker) |
| 16.5 | "Keep me signed in": renewed while used; without it the session ends with the last page (grace), idle or a restored tab | ✅ (unit, API, Chrome, WebKit) · 🟡 real phones closing tabs and apps |
| 16.6 | Install button and floating notice switched separately; iPhone/iPad: Safari only, bullet steps | ✅ (API, WebKit) |
| 16.7 | Catalog of 222 known companies (domain → name, style, contrast-settled theme; logo read once per company); builder and review sheets | ✅ (unit, API, every card reviewed on contact sheets) · 🟡 logos of sites that block this sandbox |
| 16.8 | Stability: no headers after a sent answer, Nuxt async context, image work bounded on a 16-thread pool, settings never wait for the store, shared health ping, alert mail back-off | ✅ (unit, local load test, Docker) · 🟡 the family's proxy and orchestrator |
| 16.9 | Problem window with its log lines; log copies on the photo address under a random UUID (no `/logs/`) | ✅ (unit, API, WebKit and Chromium at 320/1366 px, Docker) |
| 16.10 | One WebP quality (87 %); SVGs rasterized once and kept; installed-app cache housekeeping (count, age, quota) | ✅ (unit incl. the worker in a sandbox, local server) · 🟡 real browsers' quotas |

## Later (not now, by request)
- Docker Swarm, Podman, Kubernetes, distributed databases (the pieces are already separate).
- Replicas as an optional add-on (backups: done in 16.7.0, Administration → Backups).
- "Secret Santa" draw, TOTP for the admin.
- More locales (es_AR, fr_FR, fr_CA were requested and then deferred; see [LOCALES.md](LOCALES.md)).
