# Status of 16.14.1 — Lista Navideña

Date: 2026-12-05. Version **16.14.1**: code complete for messages 30–56. No migration since 16.14.0 (whose
`016_15_pack_contents` still applies from 16.13.x or older); 16.14.0 → 16.14.1 is only new images and back is only
the old ones. Guides: `deleteme.current_deployment.upgrade.md` (production 16.13.0 or 16.14.0 → 16.14.1),
`deleteme.upgrade.md`, `deleteme.deploy.md`; `.env`: `deleteme.current_deployment.env`.

**Checked in this round:** ESLint and the repository checks (no finding), vue-tsc (no error), 520 unit tests, 49
integration tests against the built app, the database scenario and the upgrade test, `yarn install --immutable`,
`yarn npm audit --all --recursive --severity low` (nothing), the pack (item, money, group with an item and a gift
card) and a list of options walked in Chrome at 320×568 and 390×844, and every page of the browser test for hydration
warnings and overflow (none). **Not run here:** Docker, Garage, nginx, the Selenium suite (driver mismatch).

## Message 56 — checklist (16.14.1)

Interpretations: "regalos de a pack" = any request that describes several gifts or one more for a group or a pack
(pack, its groups, options, several gift cards); a gift on its own keeps its screens ("no lo fuerces": its three
screens each say something different). "Pasos levemente más grandes" = two screens joined only where the second is
short or optional: where to buy it + the stars in one row + the details folded; a gift card's company + its amount.
The pack's own editor and its groups stay screens of their own (the critical changes of step). "Correos, avisos y
conteo de regalos" = every number of gifts people or the admin see; the technical ceiling of 200 rows per list stays
a count of rows (it protects the server), and its message says so.

| Point | Where it lives |
|---|---|
| Merged screens and when | `route.ts` (`isCompactRequest`, `itemMore`, `cardWhole`), `checks.ts` |
| Their components | `RequestItemMoreStep.vue`, `RequestCardWholeStep.vue`, `RequestMoreDetails.vue`, `RequestItemDetailFields.vue`, `RequestNotesField.vue`, `PriorityPicker.vue` (`compact`) |
| Counting a group once (server) | `reminder-repository.ts`, `member-mail-repository.ts`, `gift-repository.ts` (`countOwnedWishes`), `account-repository.ts`, `system-repository.ts`, `admin-gift-*.ts` |
| Counting a group once (pages) | `gift-entries.ts` (`countGiftEntries`), `OwnGiftTabs.vue`, `ClaimedGiftsSection.vue`, `reservations.vue`, `gift-summary.ts`, `admin/gifts.vue` |
| Texts | `reminders.ts`, `mail.ts` (`optionsReminder.current`), `errors.ts` (`giftLimit`), `admin.ts` (`gifts.countElements`), `priority.ts` (`short1…3`), `gift-request.ts` |

## Earlier: 16.14.0

Date: 2026-12-05. Version **16.14.0**: code complete for messages 30–55 (see [REQUESTS.md](REQUESTS.md) and
[CHANGELOG.md](CHANGELOG.md)). **One migration, `016_15_pack_contents`** (rules only: a CHECK and four trigger
functions; no row, id or file touched). 16.13.x or 16.12.0 → 16.14.0 applies it alone; older versions get every
missing migration once, on the first start; a new installation gets the same schema in one step. Same images,
compose files, `.env` and outside proxy. Going back means restoring the database (earlier versions refuse it).
Guides: `deleteme.current_deployment.upgrade.md` (production 16.13.0 → 16.14.0), `deleteme.upgrade.md`,
`deleteme.deploy.md`; `.env`: `deleteme.current_deployment.env`.

**Checked in this round** (with the npm registry, PostgreSQL 16 and Chrome; no Docker, Garage or nginx here): ESLint
over the whole project and the repository checks (no finding; 16 migrations released and unchanged); vue-tsc (no
error); 513 unit tests; 48 integration tests against the built app (`node .output/server/index.mjs`, local storage);
the database scenario (new installation and every migration) and the upgrade test (16.1 → all: same schema and data);
the **production backup (16.13.0)** restored into a scratch database and opened by this build with its keys
(`016_15` applied, ready, 72 gifts / 43 grouped unchanged, settings defaults for the new key); `yarn install
--immutable` and `yarn npm audit --all --recursive --severity low` (no advisory); the request walked in Chrome at
320×568, 360×740, 390×844, 740×360 and 1280×900 (every route: simple, options with and without repetition, pack with
money, a gift card and a group, money, one and several gift cards, from a group and from a pack), the giver's side
(amounts, the reservations page) and every page of the browser test for hydration warnings and overflow (none).
**Not run here:** Docker builds, Garage, nginx, the Selenium suite (its ChromeDriver 147 does not match Chrome 158
here; its checks were repeated with Playwright).

## Message 55 — checklist (16.14.0)

Interpretations: "un grupo además puede tener dinero hasta una vez, y puede tener giftcards, y lo mismo con cada
subgrupo en el pack" = a pack and each of its groups hold at most one money (the request enforces it; the server
refuses a second money in the same part) and any gift cards. "Los puntitos se ajustan dinámicamente" = the dots are
the screens walked plus the route predicted from the answers so far. "No hagas demasiados pasos" = kind and mode on
one screen, money on one screen, details and stars together, the pack's rule and contents on one screen. "Toggles en
el panel de admin" = the existing per-field modes plus a new block for the questions that are not fields.

| Point | Where it lives |
|---|---|
| Steps, dots, route, skipped screens | `app/components/gift/request/*`, `app/utils/gift-request/route.ts`, `visibility.ts` |
| Packs: items, groups, money once, gift cards, optional items | `pack-structure.ts`, `gift-request-actions.ts`, `RequestPackStep.vue`, `RequestGroupStep.vue` |
| Saving (request keys, structure, partial failures) | `app/composables/gift-request-submit.ts`, `gift-request-flow.ts` |
| Admin toggles | `shared/domain/gift-request-modes.ts`, `GiftRequestModesEditor.vue`, `FieldModePicker.vue` |
| Database rules | `server/assets/migrations/016_15_pack_contents.sql`, `schema/current.sql`, `tests/db/scenario.sql` |
| Giving a pack with amounts | `set-claim-service.ts`, `gift-set-amounts.ts`, `GiftSetAmountField.vue` |
| Tests | `tests/unit/v16-14-0-request-*.test.ts`, `tests/integration/v16-14-packs.test.ts` |

Decisions: at most two shops per gift (the existing main one and "also at"); stars belong to each gift (a pack has no
stars of its own); "Surprise me" asks from 0 up to the kind's default maximum (or the site's highest amount) and is
shown as "any amount"; several gift cards become a pack choosing one; options without repetition become a pack
choosing that many distinct gifts (with repetition, the classic group of options); a pack that chooses among its
items holds no groups; an optional group "all together" is a part asking from 0 to all of it.

## Earlier: 16.13.1

Date: 2026-12-03. Version **16.13.1**: code complete for messages 30–54 (see [REQUESTS.md](REQUESTS.md) and
[CHANGELOG.md](CHANGELOG.md)). **16.13.1 adds no migration**: 16.13.0 or 16.12.0 → 16.13.1 changes nothing in the
database; 16.11.2 → 16.13.1 applies only 16.12.0's `016_14_photo_copies_retry`; older versions as in 16.13.0 (each
missing migration once, on the first start). A new installation gets the same schema in one step. Same images,
compose files, `.env` and outside proxy. Guides: `deleteme.current_deployment.upgrade.md` (16.13.0, 16.12.0 or
16.11.2 → 16.13.1), `deleteme.upgrade.md`, `deleteme.deploy.md`; `.env`: `deleteme.current_deployment.env`.

**Checked in this round** (no access to the npm registry, Docker Hub, nginx or Garage here; the shell has no network):
TypeScript of the server, shared code and app, templates included (no errors); the repository rules (no finding left
anywhere: names, file length counted like the project's ESLint `max-lines`, verbs, field marks, hidden characters,
migration checksums: 15 released and unchanged); unit tests (454: the same 8 failing as before because they need
modules missing here; the new ones pass: the dependency policy and its report, the lockfile without the flagged
versions, the editor's undo with the crop's shape, an answer kept under the query that asked for it, a request key
tied to one operation and to the session (not the token), ids that survive a lost answer, the edit following its
photo's key while photos move or disappear, one EXIF parser in both byte orders and impossible dates refused, crop
edges inside the photo); the editor's drawing in headless Chrome after the restructuring (the same pixels as in
16.13.0); every SQL statement PREPAREd against PostgreSQL 16 (318); the database tests (new installation and every
migration: same schema); real upgrades with data as the database's own (non-superuser) owner from 16.13.0, 16.11.2
and 16.7.0 (reservations, gifts and units taken identical; schema, `pg_dump` and migration history equal to a new
installation). Advisories checked by hand (Snyk and GitHub's database) for the 31 direct packages (none) and the
transitive packages with a history of advisories (vite, node-forge: fixed here; picomatch: one Snyk-only medium
entry with no fixed version anywhere). **Not run here:** `yarn install` and `yarn npm audit` against the registry
(the build does both and applies the policy), `nuxt build`, ESLint, vitest itself, Docker, nginx and Garage.

## Message 54 — checklist (16.13.1)

Interpretations: "directos sin vulnerabilidad de ningún tipo / dependencias hasta leves" = the policy is applied by
the build to the real audit of the production tree (`yarn npm audit --environment production --recursive`).
"Minimiza el daño… sobre todo para nitro" = fixed versions forced inside the same major lines, Nitro moved to its
latest 2.x within Nuxt 4.6.4's range; Nuxt itself not moved to 4.7 (router, watcher and dev tools change: its own
release). "Agrega las consideraciones de reestructuración" = both reviews applied where they hold without changing
what people see or the data (see the table); the durable idempotency table the design review proposes is NOT added
(a migration plus every write service joining one transaction): the confirmed case (creating) is fixed without it.

| Point | Where it lives |
|---|---|
| tar, cross-spawn, vite, node-forge, devalue, Nitro, patches | `package.json` (`resolutions`), `yarn.lock` |
| Policy in the build, report and runtime inventory | `scripts/audit-policy.mjs`, `Dockerfile` |
| Backups/restores: preparation protected, phases, journal, logged failures | `backups/backup-service.ts`, `restore-service.ts`, `restore-phases.ts`, `restore-storage.ts`, `core/logging/failure-notes.ts` |
| Shutdown drains running work | `plugins/01.bootstrap.ts`, `core/async/repeating-task.ts` |
| Editor: snapshot undo, stale openings, edit by key, crop edges | `composables/photo-editor.ts`, `media/PhotoEditor.vue`, `composables/gift-photo-editing.ts`, `utils/image/photo-edit-geometry.ts` |
| Page data per query | `composables/cached-data.ts`, `composables/gift-explorer.ts`, `utils/gift-search-query.ts` |
| Idempotency | `core/http/request-replay.ts`, `core/http/created-once.ts`, the gift, extra gift and finance POST routes |
| Contracts, flags, CQS, duplication, comments, format, names | see CHANGELOG 16.13.1 |
| Tests | `tests/unit/v16-13-1-*.test.ts`, `api-client.test.ts`, `integration/admin.test.ts`, updated older tests |

## Message 53 — checklist (16.13.0)

Interpretations: "revisa cada contenedor de que no falle en 16.12.0/16.12.1" = 16.12.1 was never released; 16.12.0 is
reviewed again and delivered inside 16.13.0. "Imagen 8192 + dibujo en alta resolución" = an edited photo is drawn at
8192 px (4096 where the device has little memory), the strokes at that size. "Descarga foto 4096 → expande a 8192" =
the whole photo saved (up to 4096) is downloaded and edited at 8192. "Si el administrador autoriza" = the existing
rule for changing photos after creating / after somebody took it. "Lottie o CSS" = CSS (no new dependency). "No
sliders para el crop" = the crop is dragged over the photo; zoom with buttons, wheel or fingers. "Caché de todo el
sitio" = every page and every size of every photo the person may see, within the device's budget.

| Point of the request | Where it lives |
|---|---|
| 1. Containers and database reviewed | real upgrades, tests/db, `docker/storage/entrypoint.sh` (`RUST_LOG`), `tuning.ts` (storage check every 5 min) |
| 2. Backdrop for pictures without background | `ui/PhotoLayers.vue`, `assets/css/main.css`, `ui/ImageLightbox.vue` |
| 3–6, 8, 9. Editor: pen 8 colors, widths, eraser, turns, mirror, reset, crop and zoom without sliders, 8192 px | `media/PhotoEditor*.vue`, `composables/photo-editor*.ts`, `utils/image/photo-edit-*.ts`, `media/ZoomButtons.vue`, `media/ImagePicker.vue`, `tuning.ts` (`MAX_INPUT_PIXELS`) |
| 4. Edit photos already uploaded (any of them) | `gallery/GiftPhotoSet.vue`, `composables/gift-photo-editing.ts`, `utils/image/photo-download.ts` |
| 7, 10. Spinner; sizes replaced only once loaded | `ui/PhotoLayers.vue`, `ui/GiftPhoto.vue`, `composables/photo-layers.ts` |
| 11. No editing offline or in maintenance | `media/ImagePicker.vue`, `media/AvatarEditor.vue`, `gallery/GiftPhotoSet.vue`, `form/SaveFooter.vue` |
| 12, 14, 15. Maintenance like offline, no sign-out, checks every 10 s and at once | `access-rules.ts`, `pages/maintenance.vue`, `service-worker-messages.ts`, `sw-template.txt`, `connectivity-monitor.ts`, `07.connectivity.client.ts`, `AccountMenuEntry.vue`, `SiteMenu.vue` |
| 13. Everything kept on the device | `images/offline-photos.ts`, `11.offline-photos.client.ts` |
| Tests | `tests/unit/v16-13-0.test.ts`, `tests/unit/v16-13-0-editor.test.ts` |

- "BE VERY CAREFUL WITH THE DATABASE. IT IS FRAGILE AND CAN BE DAMAGED IRREVERSIBLY": no migration; released ones
  unchanged; real upgrades checked.

## Message 52 — checklist (16.12.0)

Interpretations: "el cuello de botella" = measured in the code path: no copy of a newer photo could be saved since
16.10.2 (their keys were refused), so every size was the whole photo, never kept, downloaded again and again through the
app; and every file (backups too) went through the app. "Que se mande directo el enlace de Garage S3 (del sitio
establecido)" = the address is the file's place in the storage, under the file entry already configured (no new
address, no change to the outside nginx). "Ya no se necesita seguridad" = photos and site files are public by address;
backups still need the admin (they hold the site's keys), but their bytes never pass through the app. "Puede requerir
cambio de contenedores / un build y un up" = nginx inside the same app image, same port: nothing else to change.

| Point of the request | Where it lives |
|---|---|
| Copies saved again, given-up photos retried | `storage/file-keys.ts`, `016_14_photo_copies_retry.sql`, `current.sql` |
| Straight from the storage, not through Node | `docker/app/nginx.conf`, `docker/app/nginx-storage-file.conf`, `docker/app/front-proxy.sh`, `docker/app/entrypoint.sh`, `Dockerfile`, `docker/storage/entrypoint.sh`, `storage/public-buckets.ts`, `s3-client.ts` |
| Public addresses (no token), old ones still answered | `images/image-url.ts`, `images/owner-ids.ts`, `images/photo-response.ts`, `images/photo-access-service.ts`, `images/image-repository.ts`, `sw-template.txt` |
| Fast backup downloads | `backups/backup-handoff.ts`, `admin/backups/[id]/download.get.ts`, `s3-signing.ts` |
| Same client addresses and checks behind the proxy | `core/http/front-proxy.ts`, `core/http/forwarding.ts`, `plugins/00.public-paths.ts`, `env-schema.ts` |
| Upgrade with build + up, nothing broken | same compose/.env/outside nginx; fallback to the app alone; tests/db; real upgrades; the four guides |
| Tests | `tests/unit/v16-12-0.test.ts`, `tests/unit/v16-12-0-proxy.test.ts` |

## Message 51 — checklist (16.11.2)

Interpretations: "que se vean rápido primero, no importa cómo" = something drawn at once with no download: a tiny
preview carried inside the page. "Cargan lenta y verticalmente" = a size painted while it downloads (the first one
was shown at once; a failed one let a larger one through): now no size is seen before it is complete. "Siempre una
vista previa extra rápida" = every gift photo with copies has a preview, existing ones included (background job).
"PWA: caché y por internet" = the preview travels with the page's data (kept offline with it); sizes come from the
device's photo cache first, then the network. "Error de implementación de Nuxt" = looked for: the server's HTML and
the first render match (no hydration difference); the real causes were the per-address limits being spent (the
PWA's background download and the server's own calls counted against the visitor) and the first size shown while
downloading.

| Point of the request | Where it lives |
|---|---|
| Instant preview inside the photo's address | `016_13_photo_previews.sql`, `current.sql`, `image-variants.ts`, `photo-previews.ts`, `image-url.ts`, `shared/media/photo-tiers.ts`, `GiftPhoto.vue`, `ImageLightbox.vue`, `PhotoLayers.vue` |
| Never painted from the top down | `PhotoLayers.vue`, `composables/photo-layers.ts` (retry, check after the page comes alive) |
| Photos never refused | `plugins/00.public-paths.ts`, `middleware/03.api-guard.ts`, `shared/config/http.ts`, `sw-template.txt` |
| Previews kept and loaded | `startup.ts`, `restore-aftercare.ts`, `image-service.ts`, `offline-photos.ts` (no preview in the offline list) |
| Upgrade, nothing broken | `016_13` only adds a column; tests/db; real upgrades; the four guides |
| Tests | `tests/unit/v16-11-2.test.ts`, `tests/unit/v16-10-2.test.ts`, `tests/db/scenario.sql` |

## Message 50 — checklist (16.11.1)

Interpretations: "pack de items" = a combined gift; "ítems opcionales" = optional parts ("maybe D or maybe E": a part
asking for 0 at least, whoever gives may leave it out), keeping at least one part that always goes. "Cierres de
sesión inesperados" = anything but signing out, "sign out on every device", an expired session, a changed password or
e-mail, a deleted or blocked account, a key rotation or a restore; found and fixed: every upgrade revoked every
session; a page reloaded while the server was starting had its cookie deleted; a backup answered "no session"; the
browser forgot the session on any 4xx; a saved "no session" copy answered offline; sessions without "keep me signed
in" ended after 30 minutes without a page (phones), when a reload came from a saved copy or in maintenance, and
after an upgrade (the tab's mark was wiped). "Independientes y sincronizadas" = each device its own session; tabs of
one browser follow each other; a page checks its session when it becomes visible or comes back online. "Lottie del
árbol" = the splash tree: once per visit, played once, held on its last full frame while loading. "Cálculo de mis
pedidos por rangos" = the summary's and home page's estimate of what one asks for. "SEO con descubribilidad opcional,
AI crawlers opcional" = indexing as before, AI crawlers on their own switch (off by default). The interjection "las
fotos tienen que cargar de a poco" = the background download of every photo at full size (and its re-download after
every upgrade) slowed the photos on screen: now only copies up to 1024 px, later, two at a time, and kept across
upgrades.

| Point of the request | Where it lives |
|---|---|
| Optional parts in combined gifts | `016_12_optional_parts.sql`, `current.sql`, `shared/validation/gift-sets.ts`, `shared/domain/gift-set-choice.ts`, `set-claim-service.ts`, `gift-set-service.ts`, `gift-grouping.ts`, `GiftSetEditorPartHead.vue`, `GiftSetEditor.vue`, `GiftSetParts.vue`, `GiftGroupingFields.vue`, `gift-form-values.ts`, `shared/validation/gift-grouping.ts` |
| No unexpected sign-outs (reload, offline/online, maintenance, upgrades) | `deployment-registration.ts`, `deployment-identity.ts`, `session-token.ts`, `purpose-token.ts`, `middleware/04.session.ts`, `session-queries.ts`, `backup-gate.ts`, `auth/keepalive.post.ts`, `composables/session.ts`, `api-failure-reactions.ts`, `plugins/10.session-lifetime.client.ts`, `plugins/12.session-sync.client.ts`, `deployment-watcher.ts`, `sw-template.txt`, tuning |
| Tree shown once, held on its last frame | `utils/splash-screen.ts`, `plugins/00.splash.client.ts` |
| Sessions per device; sign out on every device | `sign-out-service.ts`, `api/v1/me/sessions/all.delete.ts`, `SessionsSection.vue`, `active-sessions.ts`, `session-tabs.ts` |
| Wish totals as ranges | `utils/wish-estimates.ts`, `utils/wish-entries.ts`, `SummaryWishesCard.vue`, `SummaryWishGroup.vue`, `HomeSummaryCard.vue`, `composables/i18n.ts` |
| Discoverability and AI crawlers, each optional | `site-identity-service.ts`, `admin-site.ts`, `InfrastructureIdentityCard.vue`, `crawler-files.ts`, `bot-detection.ts`, `middleware/02.robots.ts`, `app.vue` |
| Photos little by little | `offline-photos.ts`, `plugins/11.offline-photos.client.ts`, `site-storage.ts`, `sw-template.txt` |
| Upgrade, nothing broken | `016_12` only widens a rule; tests/db; real upgrades; the four guides |
| Tests | `tests/unit/v16-11-1.test.ts`, `tests/db/scenario.sql` |

## Message 49 — checklist (16.11.1)

Interpretations: "las opciones" = every option of a group of options and every element of a combined gift ("de a
pack"), wherever they are listed one by one: the group's window, the combined gift's window and its editor («Ordenar o
quitar partes», the screenshot). "Fecha de creación" = date and time (two copies of the same gift are usually saved
minutes apart), in the site's time zone, for the owner and for whoever gives. The editor's minimum, maximum and units,
which had no label on screen in the screenshot, now show it.

| Point of the request | Where it lives |
|---|---|
| Name, creation date and photo in a group of options | `app/components/gift/GiftGroupModal.vue`, `app/components/gift/GiftCreatedLine.vue` |
| Same in a combined gift (window and editor) | `app/components/gift/sets/GiftSetParts.vue`, `GiftSetElementTag.vue`, `GiftSetEditorChoice.vue`, `GiftSetRemovedList.vue`, `GiftSetEditor.vue` |
| Upgrade, nothing broken | no migration, no change of data; the four guides |
| Tests | `tests/unit/v16-11-1.test.ts` |

## Message 48 — checklist (16.11.0)

Interpretations: "un márgen invisible sobre el que no se cierre" = with a mouse or pen, a margin around the modal of
12 % of the window's shorter side (64–160 px, the orange band of the screenshot) where a click does nothing; a tap
with a finger has no margin; the press must begin and end beyond it. "Rápidamente (pero no demasiado)" = 220 ms, the
modal slightly sinking while it fades, the blurred layer fading with it; instant with animations off or reduced.
"Siempre debe pasar … por la secuencia" = no size is skipped any more, not even one the device already has (16.10.2
skipped those); a size that fails is skipped. "Íconos en general, incluida la webapp pwa (si no se ha instalado)" =
favicon (ico/svg/png), touch icons and the manifest the browser would install; an installed app keeps the icon it
was installed with (the system's). "Añade por qué regalar" = "Por regalar" (to give), which replaces "Regalos
solicitados que planeo regalar"; "orden por prioridad" = the owner's stars, most wanted first, ties in the previous
order; "cantidad" = units taken, or whole combined gifts. "Grupos se deben ver como grupos" = one block per group of
options or combined gift, with its heading, in the group's own order. The top keeps the animation with the page's
name ("Resumen") instead of the removed title and greeting.

| Point of the request | Where it lives |
|---|---|
| Protected margin for mouse clicks; ✕ and Esc always close | `app/utils/modal-dismiss.ts`, `app/components/ui/BaseModal.vue` (`rememberPress`, `closeOnBackdropClick`) |
| Animated close (modal and blurred layer to opacity 0) | `BaseModal.vue` (`startClosing`), `app/utils/modal-snapshot.ts`, `main.css` (`ln-modal-out`, `ln-backdrop-out`) |
| Photos always climb from low res | `app/composables/photo-layers.ts` |
| Admin icons with a gear | `scripts/generate-admin-icons.mjs`, `server/assets/site/admin-*`, `app/app.vue`, `nuxt.config.ts` (keyed links), `server/modules/site-files/web-manifest.ts`, `server/routes/manifest.webmanifest.get.ts` |
| Summary: no title/greeting; budget as is; "Por regalar"; grouped wishes; extras as is | `pages/summary.vue`, `SummaryHero.vue`, `SummaryGivingCard.vue`, `SummaryGivingRow.vue`, `SummaryWishesCard.vue`, `SummaryWishGroup.vue`, `SummaryWishRow.vue`, `SummaryTable.vue`, `utils/gift-summary.ts` (`sortByPriority`, `groupWishes`), `main.css` |
| Upgrade, nothing broken | no migration, no change of data; the four guides |
| Tests | `tests/unit/v16-11-0.test.ts` |

## Message 47 — checklist (16.10.3)

Interpretations: the duplicate is a write sent twice (a lost answer: the browser tried the next API address; the
server only ever inserts a gift once per request), so the fix makes every creating write idempotent by a key, plus a
form that sends once and keeps its key on a retry. "Eliminar partes … si nadie lo ha tomado" = take out elements,
choices or whole parts (deleted with their photos) while nobody gives the set; owners who may not know whether
somebody gives it find out from the server's refusal, as with any change of composition since 16.8.0. "Reordenar las
sub-partes de una misma categoría" = the choices (alternatives) of one part, and the elements sharing a choice.

| Point of the request | Where it lives |
|---|---|
| The element created twice | `server/core/http/request-replay.ts`, `api-handler.ts` (`{ once: true }` on 14 creating routes), `shared/http/request-key.ts`, `app/services/api/api-client.ts` (one key per write, for every address), `01.cors.ts`; `app/composables/gift-form.ts` (one send at a time, same key on a retry) |
| Take out elements or parts while nobody gives it | `gift-set-service.ts` (`removedGiftIds`: deleted with their photos, refused while given), `shared/validation/gift-sets.ts`, `GiftSetParts.vue` (trash button), `GiftSetEditor.vue` + `GiftSetRemovedList.vue` ("Remove part", "Put back"), `composables/gift-set-owner.ts` |
| Reorder the choices of a part (and the elements sharing one) | `GiftSetEditorChoice.vue`, `utils/gift-set-draft.ts` (`moveDraftAlternative`, `moveDraftGift`) |
| Upgrade, nothing broken | no migration, no change of data; the four guides |
| Tests | `tests/unit/v16-10-3.test.ts` |

## Message 46 — checklist (16.10.2)

Interpretations: "low / mid / high res" = the view's sizes in order (lists 64 → 128 → 256, details up to 1024, zoom
64 → … → 1024 → the photo, 4096). "Si es que no la tiene cargada ya o en caché" = a size this page already showed or
that the installed app keeps (its photo cache) is used at once, skipping the smaller ones. "Fade in rápido" = 180 ms
(the site's animation settings apply: instant when off, 0.12 s when reduced). "El mínimo requerido … un slider de
32×32 a 8192×8192" = an admin setting (both sides, 17 stops, 256 by default as before) for gift and extra-gift photos;
"downscale en el servidor para el match" = a photo larger than 4096 is sent large enough for the minimum and the
server scales it down to 4096 (the size every photo is kept at).

| Point of the request | Where it lives |
|---|---|
| Layers: low res below, next on top at 0 %, quick fade in, the lower one removed at 100 % | `app/components/ui/PhotoLayers.vue`, `app/composables/photo-layers.ts` (replaces `progressive-image.ts`) |
| Each size waits for the previous one, unless already loaded or cached | `photo-layers.ts` (`shownOnThisPage`, the `ln-media` cache of `sw-template.txt`, `findReadyTier`, `skipAhead`) |
| Zoom 64 → 128 → 256 → 512 → 1024 → 4096 | `ImageLightbox.vue`; `shared/media/photo-tiers.ts` (64 and 128 px copies); `GiftPhoto.vue`, `UserAvatar.vue` |
| The new copies, for new and older photos | `image-variants.ts` (only missing copies), `016_11_photo_sizes.sql` (+ `current.sql`), `served-size.ts` (next larger copy stands in), `photo-response.ts`, `offline-photos.ts`, `sw-template.txt` |
| Minimum photo size: slider 32 → 8192 | `PhotoMinSideField.vue` (Settings → Photos), `shared/media/photo-min-side.ts`, `photoMinSide` in `site-settings.ts`, `admin-site.ts`, `contracts/settings.ts` |
| Larger than 4096: the server scales it down | `image-processing.ts` (`processGiftPhoto(data, minSide)`, `computeMaxInputPixels`), `gift-photo-upload.ts`; browser: `image-preparation.ts` (`prepareGiftPhoto`, `planUploadSize`), `image-encoding.ts` (lower quality instead of smaller), `PhotoCropper.vue` (says it at once) |
| Upgrade, nothing broken | `016_11` only adds a size and marks photos; the real upgrades above; the four guides |
| Tests | `tests/unit/v16-10-2.test.ts` |

## Message 45 — checklist (16.10.1)

Interpretations: "mucho salto de línea" = the words broken inside the segmented controls (the site hyphenates text and
lets flex children shrink to nothing, so in three narrow columns "Oculto" became "Ocu-lto"); the fix keeps every
choice on one line and gives the controls room. "Varios grupos chicos" = one card per subject, one at a time behind
tabs, still saved together (one request with only what changed), so nothing about how settings are stored changes.

| Point of the request | Where it lives |
|---|---|
| No broken words in the field modes and editing rules | `FieldModePicker.vue`, `EditRulePicker.vue` (`whitespace-nowrap`, `hyphens-none`, a container query for four in a row on phones), `GiftFieldModesEditor.vue`, `GiftEditRulesEditor.vue` (one kind at a time behind `SegmentedTabs`) |
| Small groups instead of one huge form | `app/pages/admin/settings.vue`, `app/utils/settings-sections.ts` (groups, icons, which setting lives where), `components/admin/settings/` (`SettingsSectionTabs`, `SettingsGroup`, `SettingsGeneralFields`, `SettingsAccountsFields`, `SettingsPrivacyFields`, `SettingsNoticesFields`) |
| Saving across groups, unsaved and error marks, the group in the address, leaving with unsaved changes | `SettingsSaveBar.vue`, `app/composables/settings-groups.ts`, `site-settings-form.ts` (`unsavedSettings`, `hasUnsavedChanges`, `discardChanges`) |
| Texts | `admin.settings.sections.*`, save bar and leave dialog (es/en); the "Recommended" explanation |
| Upgrade, nothing broken | no migration, no server change; `tests/db/upgrade.sh`; the four guides |
| Tests | `tests/unit/v16-10-1.test.ts` |

## Message 44 — checklist (16.10.0)

Interpretations: "una versión simplificada entre explorar e inicio" = a new page and navigation entry in second place
(Home, **Summary**, Explore, My list, Reservations, Finances), at `/summary` under the member's own prefix like the
other own pages. "Precio estimado" of a gift the member gives = their part (what counts in their budget), with the
whole when it is shared. The trash of a gift they give releases it (one gift, their money, or a whole combined gift)
with the usual confirmation; a share in someone else's gift opens its details instead (leaving a split is decided
there). "Información base de utilidad" on Home = the season in four figures and the way to the summary.

| Point of the request | Where it lives |
|---|---|
| A simplified page between Explore and Home | `app/pages/summary.vue`, `PAGE_PATHS.summary`, `app/utils/own-paths.ts` (`summary` own page), `navigation.ts`, `08.warmup.client.ts` (offline copy), `02.robots.ts` (private) |
| Budget, total spent, what is left, edit budget | `SummaryBudgetCard.vue` (with `BudgetDialog.vue`) |
| Things I would like (no guarantee): photo, name, description, place, link, price, edit, delete, add | `SummaryWishesCard.vue`, `SummaryWishRow.vue`, `summary-actions.ts` (gift form, details, delete) |
| Requested gifts I plan to give: who, name, estimated price, delete, choose a gift | `SummaryGivingCard.vue`, `SummaryGivingRow.vue`, `app/utils/gift-summary.ts` (`buildGivingRows`), `summary-actions.ts` (release) |
| Extra gifts: photo, recipient, name, description, place, link, price, edit, delete, add | `SummaryExtrasCard.vue`, `SummaryExtraRow.vue`, `summary-extras.ts` (with `ExtraGiftModal.vue`) |
| Its own Lottie and animation on top | `SummaryHero.vue`, `scripts/lottie/summary-animation.mjs` → `lottie-summary.json`, `lottie-icon-table.json` (`icon-animations.mjs`), `main.css` (`.ln-summary-hero`, `.ln-summary-badge`) |
| The site's style everywhere (glass cards, display titles, buttons, chips, light/dark, phones) | the site's own classes; `SummaryTable.vue` + `main.css` (`.ln-summary-table`: rows as cards on phones) |
| Useful information on Home and a button to the summary | `HomeSummaryCard.vue`, `MemberHome.vue` (quick button too), `summary-data.ts` (shared with the page), `summarizeSeason` |
| Phones: the budget dot still visible | `MemberNav.vue` (dot on "More") |
| Upgrade, nothing broken | no migration; `tests/db/upgrade.sh`; the real upgrades above; the four guides |
| Tests | `tests/unit/v16-10-0.test.ts` |

## Message 43 — checklist (16.9.0)

Interpretations: *(5 × A or 3 × (B or C))* = a part with two **alternatives**: "5 of A" or "3 in total shared among B
and C" (any mix, e.g. 2 B + 1 C), each with its units per combined gift; *(1 × H or 1 × F)* = two alternatives of one
unit. "Sets" are now called **combined gifts** everywhere. "Hasta 5 en una ventana móvil de 2 días contando cada 6
horas" = the current 6-hour block (UTC 00/06/12/18) and the 7 before it; each person counted alone. "Siempre y cuando
el usuario no haya puesto en su perfil" = unless the member's own **"most gift options I want"** (profile) already
cancels that stage, as with the other reminders. The reminder e-mail is a **possibility**: a notice the admin ticks
per stage (off by default). "Push activado por defecto" = the site setting counts as on unless the admin saved it off;
each device subscribes by itself (browsers that need a tap show a card). "Subir una foto debe ser claro" = an explicit
*Choose a photo* button and states (dragging, chosen). The budget had already moved to *Finances* in 16.6.0.

| Point of the request | Where it lives |
|---|---|
| (5 × A or 3 among B and C) + D + E + (H or F): alternatives with units | `016_10_combined_gifts.sql` (+ `current.sql`): `gift_part_alternatives`, `gifts.alternative_id`, `gift_group_taken`, `gifts_set_part_guard`, `gift_reservations_guard`, `gift_set_claims_check`, `gift_part_alternatives_guard`, `gifts_alternative_cleanup`; `shared/domain/gift-set-choice.ts`, `shared/validation/gift-sets.ts`, `gift-part-repository.ts`, `gift-set-service.ts`, `set-claim-service.ts`, `gift-grouping.ts` |
| Combined-gift marker on the card (icon) and in the details | `CombinedBadge.vue` (in `GiftGroupCard.vue`, `GiftDetailModal.vue`), `CombinedGiftNotice.vue` |
| The giver chooses; prices or price ranges added up | `GiftSetParts.vue` (steppers for shared units), `gift-set-picker.ts`, `GiftSetModal.vue`, `app/utils/gift-sets.ts` (`describeSetPriceSpan`, `describePicksTotal`) |
| Clear in the giver's list: one group, partial state per element | `ReservedSetCard.vue`, `ReservedGiftsSection.vue`, `ReservedGiftRow.vue`, `app/utils/reserved-entries.ts`, `set-progress.ts` |
| Owner's editor with alternatives and units | `GiftSetEditor.vue`, `app/utils/gift-set-draft.ts`, `PUT /gift-groups/:id/structure` |
| Pack photos shown like options | `GiftSetParts.vue` (option-size photos + `OptionBadges`), `GiftPhotoSet.vue` |
| Admin e-mails to 1 or several members, 5 / 2 days / 6-hour blocks, separate counts | `shared/domain/member-mail-limits.ts`, `server/modules/member-mails/admin-mail-service.ts`, `member-mail-repository.ts` (advisory lock per person), `GET/POST /admin/member-mails`, `app/pages/admin/messages.vue`, `member-mail-composer.ts`, `mail/messages/member-mails.ts` |
| Recommended field mode (hidden / optional / recommended / required), modal once per gift, in the event list | `shared/domain/gift-fields.ts` (`FIELD_MODES`, `listMissingRecommendedFields`), `FieldModePicker.vue`, `RequiredMark.vue`, `RecommendedFieldsModal.vue`, `gift-form.ts`, `gift-recommendations-service.ts`, `POST /gifts/:id/recommendations-seen` (audit `gift_recommendations_skipped`), `gifts.recommendations_seen_at` |
| A recommended photo = the main one, only one | `gift-fields.ts` (`photo`), `gift-photo-service.ts`, `RecommendedFieldsModal.vue` |
| A more visible bell | `NotificationBell.vue`, `main.css` (`.ln-bell-alert`, `.ln-bell-badge-ping`) |
| Notifications + push on by default on every device | `site-settings.ts` (`pushEnabled` unless saved off), `PushPrompt.vue` (auto-subscribe, card with a one-day snooze) |
| Reminder e-mails (≤ 1 a day), always a suggestion, unless the profile's maximum cancels it | `shared/domain/gift-reminders.ts` (`email` notice), `reminder-service.ts`, `reminder-mail-service.ts`, `member-mail-repository.ts` (`listReminderMailTargets`), `ReminderStagesCard.vue`, `mail.optionsReminder` |
| Unique phone; duplicates: the first account keeps it; checked on every new account | `016_10` (audit `phone_duplicate_cleared`, `user_profiles_phone_unique`), `accounts/phone-uniqueness.ts`, `registration-service.ts`, `admin-accounts-service.ts`, `profile-service.ts` |
| A member allowed by the admin sends ONE invitation e-mail | `016_10` (`account_invitations`), `server/modules/invitations/*`, `/admin/users/:id/invitation`, `/me/invitation`, `/auth/register/invitation`, `MemberInvitationCard.vue`, `InviteCard.vue`, `auth/create.vue` (`#invite=`) |
| A clear photo upload | `PhotoDropZone.vue`, `image.*` texts |
| A more visible "no guarantee" when asking for a gift | `NoGuaranteeCheck.vue` |
| Backups portable between machines, with the keys | `backups/backup-keys.ts`, `backup-package.ts`, `restore-validate.ts`, `restore-service.ts`, `keys-store.ts`, `password-hashing.ts` (`PASSWORD_PEPPER_PREVIOUS`), `secret-box.ts`, `mail-settings-service.ts` (`resealMailSecrets`), `vapid-keys.ts` |
| Notice after signing up | `users.expectations_pending`, `expectations-service.ts`, `/me/expectations`, `ExpectationsNotice.vue` (`app.vue`) |
| Budget in Finances; initial value ± incomes and expenses | already since 16.6.0: `budget-service.ts`, `finance-totals.ts` |
| Upgrade 16.7.0 → 16.9.0 without breaking anything | one transaction, additive (except the requested phone cleanup); `tests/db/upgrade.sh`; the real upgrades above; the four guides |
| Tests | `tests/unit/v16-9-0.test.ts`, `tests/unit/v16-8-0.test.ts` (adapted), `tests/db/scenario.sql` (16.9.0 section), `tests/db/upgrade.sh` |

## Message 42 — checklist (16.8.0)

Interpretations: "cambiar un regalo de grupo" = create a gift made of several elements (a **set**) and also turn an
existing group of options into a set (and back) while nobody gives it. *n* and *m* = a minimum and a maximum the owner
sets per choice (the minimum at least 1, as asked: "al menos un A o B"). One giver gives the whole set; each element they
give can be split with others like any reserved gift. A set with quantity > 1 is given in whole sets.

| Point of the request | Where it lives |
|---|---|
| Several elements in one gift, each with its own links | `016_09_gift_sets.sql` (+ `current.sql`): `gift_groups.kind`, `gift_group_parts`, `gifts.part_id`; `gift-part-repository.ts`, `gift-grouping.ts` (`resolveSetPart`), `GiftGroupingFields.vue` ("part of a set") |
| Change a group: options ⇄ set | `gift-set-service.ts` (`saveOwnSetStructure`), `PUT /gift-groups/:id/structure`, `GroupOwnerActions.vue` ("Turn into a set"), `GiftSetEditor.vue` |
| *Pencil (A or B) + C + D + (E or F)*: parts, always-included and choices with n/m | `gift_group_parts.pick_min/pick_max`, `shared/domain/gift-set-choice.ts`, `shared/validation/gift-sets.ts`, `GiftSetParts.vue`, `gift-set-picker.ts` |
| At least one A or B and one E or F, C and D always | `resolveSetChoice` (app) and `gift_set_claims_check` (database, at commit) |
| Giving the set whole | `set-claim-service.ts` (`claimSet`), `POST /gift-groups/:id/set-claim`, `GiftSetModal.vue`; `reservation-service.ts` / `group-reservation-service.ts` refuse single elements, release the whole set |
| Units, limits, rollover, blocking | `gift_group_taken` (repositories, `season-rollover-repository.ts`), `gift_groups_units_guard`, `unfreeze_account` (whole set or none) |
| Upgrade, not a redeploy; first deployment too | one additive migration; `current.sql`; the four guides |
| Tests | `tests/unit/v16-8-0.test.ts`, `tests/db/scenario.sql` (16.8.0 section), `tests/db/upgrade.sh` |

## Message 41 — checklist (16.7.0)

Interpretation: "una funcionalidad de comentarios" = the feature the message's comments describe (backups, restores,
maintenance slider, lost photos, reserved terms). Nuxt does everything itself (no sidecar): the app image gains
`pg_dump`/`psql` 17, which keeps the stack at four services and the upgrade a plain `down / pull / up`.

| Point of the request | Where it lives |
|---|---|
| Backups tab, manual any time, automatic schedule (off, daily, 04:20, site zone) | `app/pages/admin/backups.vue`, `BackupScheduleCard.vue`, `shared/domain/backup-schedule.ts`, `backup-schedule-service.ts` (slot written before it starts: never retried in a loop), `POST /admin/backups`, `PUT /admin/backups/schedule` |
| Maintenance during the copy, 5 min or until done; admin's bar works meanwhile | `backup-gate.ts` (gate with its own end; admin recognised from memory), `03.api-guard.ts`, `04.session.ts`, `authentication.ts`, `site-settings-service.ts` (overlay), `public-settings-service.ts`, `background-pause.ts`, `BACKUP_FREEZE_MAX_SECONDS` |
| Stop the transactions, freeze, unfreeze | `database-freeze.ts` (SHARE locks, REPEATABLE READ, exported snapshot, lock_timeout, idle_in_transaction_session_timeout), `backup-capture.ts` |
| `backup_completo_<time>.sql`, zip -9, `bak`, name with db/version/time | `pg-tools.ts` (`dumpDatabase`), `zip-writer.ts` / `zip-reader.ts`, `backup-package.ts`, `backup-store.ts`, `shared/domain/backup-archive.ts` |
| One proportional bar, live log | `backup-job.ts` (weighted steps, never back), `BackupJobPanel.vue` (admin layout), `backup-job.ts` (client), `GET /admin/backups/job` |
| URL saved in the database, table with versions | `016_08_backups.sql` (+ `current.sql`), `backup-repository.ts`, `backup-admin-service.ts`, `BackupList.vue` |
| Restore: same version (manifest and dump), S3 or upload, 3 modals, disabled when incompatible, temporary backup, go back on failure | `restore-service.ts`, `restore-validate.ts`, `restore-database.ts` (one checked transaction), `restore-storage.ts`, `restore-aftercare.ts`, `dump-guard.ts`, `backup-upload.ts`, `BackupRestoreDialog.vue` |
| Never blocked forever, admin connection lost, corrupt backups | gate deadline + timers (`closeSite`), job runs on the server, every check before/during/after (`backup-checks.ts`, CRC read-back, size read-back, row counts) |
| Maintenance slider 10 min / 2 days, countdown in the blue bar | `MaintenanceFields.vue`, `maintenance-timer.ts`, `settings.patch.ts`, `ConnectivityBanner.vue` |
| Lost-photo picture, server checks S3 | `gift-missing.svg`, `avatar-missing.svg`, `image-presence.ts`, `photo-response.ts`, `image-url.ts` |
| Reserved terms (`bak`, bucket names, backup words) | `shared/text/reserved-names.ts`, `server/modules/accounts/reserved-names.ts` |
| Upgrade and first deployment | `016_08_backups` + `current.sql`, `Dockerfile` (`postgresql17-client`), optional env (`env-schema.ts`, `.env.example`), the guides |
| Tests | `tests/unit/v16-7-0.test.ts`, `tests/unit/v16-7-0-zip.test.ts`, `tests/db/scenario.sql` (16.7.0 section), `tests/db/upgrade.sh` |

## Message 40 — checklist (16.6.1)

| Point of the request | Where it lives |
|---|---|
| The owner moves the options of a group up or down; givers see the same order | `016_07_option_order.sql` (+ `current.sql`: column and trigger), `gift-group-repository.ts` / `gift-group-service.ts` (`sortOwnGroupOptions`), `PUT /gift-groups/:id/order`, `gift-repository.ts` (order of a group's options), `gift-mapper.ts` (`optionPosition`), `gift-entries.ts` (`sortGroupOptions`), `gift-group-picker.ts` (`moveOption`), `GiftGroupModal.vue`, `OptionOrderButtons.vue` |
| Upgrade, not a redeploy | one additive migration; the guides |
| Tests | `tests/unit/v16-6-0.test.ts` (16.6.1 section), `tests/db/scenario.sql` (16.6.1 section), `tests/db/upgrade.sh` |

## Message 39 — checklist (16.6.0)

| Point of the request | Where it lives |
|---|---|
| Admin: every gift in a list like the options' (small photo and details), state (reserved / bought / under the tree / extra gift), who gives it to whom behind an eye | `server/modules/admin-gifts/` (repository, service, audit), `server/api/v1/admin/gifts/*`, `shared/contracts/admin-gifts.ts`, `app/pages/admin/gifts.vue`, `app/components/admin/gifts/AdminGiftListItem.vue`, `navigation.ts` (side bar), `photo-access-service.ts` |
| Open a gift as a giver or as the person who asked | `AdminGiftPreviewModal.vue`, `gift-queries.ts` (`getAnyGiftAs`), `GET /admin/gifts/:id?as=` |
| As the owner: edit any field even if locked for them; the owner not told; givers told as usual, never "the admin"; in the logs | `gift-service.ts` (`GiftChangeOptions.asAdmin`), `gift-photo-service.ts`, `gift-edit-rules.ts` (`buildUnrestrictedEditRules`), `admin-gift-audit.ts` (`gift_admin_updated` + app log), `gift-form.ts` / `GiftFormModal.vue` (admin mode), `admin-gift-service.ts` (client) |
| One budget: initial budget in the finances; incomes and expenses (shipping, unexpected…) adjust it | `016_06_initial_budget.sql`, `current.sql`, `account-repository.ts`, `budget-service.ts`, `finance-service.ts`, `shared/domain/finance-totals.ts`, `budget-status.ts`, `InitialBudgetCard.vue`, `BudgetCard.vue`, `BudgetDialog.vue`, profile and admin editor without budget |
| Migration of the two values (budget wins, else the opening balance) | `016_06_initial_budget.sql`; `tests/db/upgrade.sh` + fixture |
| Asked at sign-up; optional/required at any time; unset stays unset; can always change | `required-fields.ts` (`initialBudget`), `SignUpBudgetStep.vue`, `sign-up-steps.ts`, `sign-up-draft.ts`, `profile-service.ts`, `finance-service.ts` (`changeInitialBudget`) |
| Finance bars per day | `finance-totals.ts` (`totalByDay`), `finance-charts.ts`, `GroupedColumns.vue` |
| Several photos: room in the detail on desktop | `GiftPhotoGallery.vue` (one row of 7 below the photo) |
| Reserved terms for names (e.g. not the admin's username) | `shared/text/reserved-names.ts`, `server/modules/accounts/reserved-names.ts` (gifts, groups, extra gifts, profile, sign-up), `username-availability-service.ts` |
| Tests | `tests/unit/v16-6-0.test.ts`, `tests/unit/budget-and-landing.test.ts`, `tests/db/scenario.sql`, `tests/db/upgrade.sh` |

## Message 38 — checklist (16.5.0)

| Point of the request | Where it lives |
|---|---|
| Admin toggles per field and kind: allow or block editing, regardless of reservations (photos, price, description, size, shop… all fields) | `shared/domain/gift-edit-rules.ts` (fields per kind, always / unreserved / never, defaults = the earlier rule), `server/modules/settings/site-settings.ts` (`gift_edit_rules`, no migration), `shared/validation/admin-site.ts`, `shared/contracts/settings.ts`, `app/components/admin/GiftEditRulesEditor.vue` + `EditRulePicker.vue` (Admin → Settings), `site-settings-form.ts`, `live-settings.ts`, `site-settings.ts` (defaults) |
| Enforced by the server | `server/modules/gifts/gift-edit-guards.ts` (fields, photos, a minimum never above what was promised), `gift-service.ts` (`changeGift`, `replaceGiftPhoto`), `gift-photo-service.ts` (add / order / remove photos, notices), `money-pledge-repository.ts` (`findLowestCommittedAmount`), `notification-repository.ts` (one notice per save); `shared/domain/claimed-gift-edits.ts` kept as the default rule |
| The form follows the rules | `app/utils/gift-edit-locks.ts`, `GiftFormModal.vue`, `GiftFormFields.vue`, `form/ItemFields.vue`, `form/AltStoreFields.vue`, `form/GiftcardFields.vue`, `form/GiftLockNotes.vue`, `gallery/LockedPhotoStrip.vue`, `gift-form.ts` (photos, derived values of locked fields dropped), `GiftOwnerPanel.vue` ("Edit" while something may change) |
| Christmas background with the photo, faint and blurred | `app/assets/css/main.css` (`<body>` without a colour of its own, the photo blurred under a lighter veil), `scripts/generate-icons.mjs` + `app/assets/site/hero-*.webp` (softened files) |
| Upgrade, not a replacement; from 16.1.1 | no migration; the four guides |
| Tests | `tests/unit/v16-5-0-edit-rules.test.ts`, `tests/db/scenario.sql` (16.5 section) |

## Message 37 — checklist (16.4.1)

| Point of the request | Where it lives |
|---|---|
| The admin signs in during maintenance | `app/utils/maintenance-access.ts`, `app/services/api/api-client.ts` (`readOfflineMessage(path)`), `app/composables/api-client.ts`, `connectivity-monitor.ts` (`releaseForExemptSession`), `07.connectivity.client.ts`; the server already let only the admin in (`login-service.ts`) |
| Automatic end of maintenance | `shared/domain/maintenance-timer.ts`, `site-settings.ts` (`maintenance_until`, computed), `site-settings-service.ts` (written off once, race-safe), `settings-repository.ts`, `admin-site.ts` (validation), `MaintenanceFields.vue`, `site-settings-form.ts`, `local-datetime.ts`, `live-settings.ts`, `access-guards.ts` / `api-failure-reactions.ts` (the end travels with the 503), `maintenance.vue`, `ConnectivityBanner.vue`, `auth/index.vue` |
| Upgrade from 16.1.1, nothing broken | no migration; `deleteme.current_deployment.upgrade.md` (also: leaving maintenance on 16.1.1 from the database) |
| Tests | `tests/unit/v16-4-1-maintenance.test.ts` |

## Message 36 — checklist

| Point of the request | Where it lives |
|---|---|
| Missing photo copies made in the background after the upgrade | `016_05_profile_photo_sizes.sql` (clears the "done" mark of every photo missing a copy), `image-variants.ts` (background job) |
| Profile photos 16 → 64 → 256 (WebP) | `shared/media/photo-tiers.ts` (`AVATAR_VARIANT_SIDES`, `listAvatarTierUrls`), `image-variants.ts`, `photo-response.ts`, `served-size.ts`, `image-service.ts`, `UserAvatar.vue` (progressive) |
| Every photo, every size, cached | `offline-photos.ts` (profile photos' sizes too), `11.offline-photos.client.ts` (hourly), `sw-template.txt` |
| Version on the admin pages | `layouts/admin.vue` |
| 1–3 stars; groups = max; per option inside; second-hand icon; reservations | `components/gift/badges/StarsBadge.vue`, `SecondhandBadge.vue`, `main.css` (`.ln-badge*`), `GiftCard.vue`, `GiftGroupCard.vue`, `GiftGroupModal.vue`, `ReservedGiftRow.vue` |
| Details unchanged | `GiftPhotoGallery.vue` / `GiftFacts.vue` untouched |
| Explore: most wanted first, second-hand first on ties | `gift-repository.ts` (order), `GiftFiltersForm.vue` (no order selector) |
| Buttons escaping the bar | `AppHeader.vue` (`.ln-nav-row`: focus ring inside), active section ring inset |
| Icons act on hover | `LottieIcon.vue` (plays on mouse hover), `NotificationBell.vue`, `main.css` (avatar lift, menu nudge), new `bell` icon (`scripts/lottie/icon-animations.mjs`) |
| Account menu with separators, theme and language in place | `AccountMenu.vue`, `AccountMenuEntry.vue`, `app/utils/account-menu.ts`, `theme-options.ts` (💻) |
| Confirm before changing / removing the profile photo | `AvatarEditor.vue` (`confirm`), `ProfileSection.vue`, `AdminProfileSection.vue`, `MemberAccountEditor.vue` |
| Remembered session → straight in; ended → sign-in; none → landing | `member-marker.ts`, `access-rules.ts` (`hadSession`), `access.global.ts`, `session-recovery.ts` (landing), `auth/index.vue` (notice), `session-queries.ts` (`ended`), `10.session-lifetime.client.ts`, `session.ts` |
| Button shadows | `main.css` (`.btn-ghost`, `.btn-danger`) |
| One star by default | `tuning.ts`, `shared/validation/gift.ts`, `016_05` (column default), `current.sql` |
| Options count more opaque, blurred | `.ln-badge-count` |
| Cached data first, then the differences with a Lottie spinner | `composables/cached-data.ts`, `utils/data-snapshots.ts`, `components/ui/RefreshIndicator.vue`, explore / member page / home / reservations / finances |
| Remove sharing a list | `MemberHome.vue`, `MemberProfileCard.vue`, `members/[publicId].vue` |
| Bell only with pending notifications | `NotificationBell.vue`, `composables/notification-feed.ts` |
| New deployment = the latest version directly | `server/assets/schema/current.sql`, `schema-baseline.ts`, `migration-runner.ts`, `check-migrations.mjs`, `tests/db/run.sh` + `upgrade.sh` |
| 16.1.1 → 16.4.0 keeps everything | `tests/db/upgrade.sh` (+ fixture: stars, second-hand, profile photo), `tests/unit/v16-4-0.test.ts` |
| Three guides and the `.env` | `deleteme.current_deployment.upgrade.md`, `deleteme.upgrade.md`, `deleteme.deploy.md`, `deleteme.current_deployment.env` |

## Message 35 — checklist

| Point of the request | Where it lives |
|---|---|
| Alternative link and shop, both optional | `016_04_alternative_store.sql`, `gift-types.ts`, `gift-fields-builder.ts`, `gift-field-rules.ts`, `gift-repository.ts` (select, insert, update, search), `gift-mapper.ts`, `shared/contracts/gift.ts`, `shared/validation/gift.ts`, `claimed-gift-edits.ts`, `gift-form-values.ts`, `AltStoreFields.vue`, `ItemFields.vue`, `GiftFacts.vue`, `GiftCard.vue` |
| Upgrade 16.1.1 → 16.3.2 without breaking anything | additive migration, `released.json`, `tests/db/upgrade.sh` + scenario, `tests/unit/v16-3-2-alt-store.test.ts` |
| Five documents | `deleteme.deploy.md`, `deleteme.upgrade.md`, `deleteme.upgrade.from-16.1.1.md`, `deleteme.upgrade.from-16.3.0.md`, `deleteme.upgrade.from-16.3.1.md` |

## Message 34 — checklist

| Point of the request | Where it lives |
|---|---|
| The no-internet message once; the page usable while it shows | `app/utils/outage-notice.ts` (once per outage, on the device), `app/components/layout/ConnectivityBanner.vue` (thin bar + bottom card), `app/assets/css/main.css` (`.ln-connection-*`: only the card takes taps), `07.connectivity.client.ts` (repeated notices quiet for 10 min) |
| The same in maintenance | same component: blue bar, the admin's message once (again only when it changes) |
| Details, my gifts, finances offline / in maintenance | saved pages (full loads from the device), `gift-detail.ts` / `gift-group-picker.ts` (the page's copy whenever the server cannot answer), `api-error.ts` (`isUnreachable`) |
| A copy of everything on the device | `08.warmup.client.ts` (every member page, about, at sign-in; persistent storage), `sw-template.txt` (260 pages, photo copies kept across versions, saved pages listed by title) |
| Upgrade from 16.3.0 and 16.1.1, or a new deployment | no migration in 16.3.1; `deleteme.upgrade.md`, `deleteme.current_deployment.upgrade.md`, `deleteme.deploy.md` |
| Tests | `tests/unit/v16-3-1-offline.test.ts`, `service-worker-housekeeping.test.ts` |

## Message 33 — checklist

| Point of the request | Where it lives |
|---|---|
| Stars from 2 up everywhere | `app/components/gift/PriorityStars.vue` in `GiftCard`, `GiftGroupCard`, `GiftGroupModal`, `GiftPhotoGallery`, `ReservedGiftRow` |
| No money (nor another kind) when adding an option to a group | `GiftKindPicker.vue` (`lockedHint`), `GiftFormModal.vue`, `gift-form.ts` (`chooseGiftKind`), server `validation.groupOnlyItems` |
| Background more blurred where supported, fainter | `app/assets/css/main.css` (`body::before`: opacity, `@supports (filter)`) |
| Price with discount, only with a link; budgets count the price | `016_03_photos_sale_price.sql` (`gifts_sale_price`), `shared/validation/gift.ts` (`checkSalePrice`), `gift-field-rules.ts`, `gift-fields-builder.ts`, `gift-repository.ts`, `gift-mapper.ts`, `SalePriceField.vue`, `gift-form-values.ts`, `GiftCard.vue`, `GiftDetailModal.vue`, `gift-rescale-repository.ts` |
| Up to 7 photos, gallery, thumbnails only with several | `gift_photos` + release trigger, `server/modules/gift-photos/*`, `server/api/v1/gifts/[id]/photos.{post,put}.ts`, `gift-photo-refs.ts`, `image-repository.ts` / `offline-photos.ts` (visibility, offline), `GiftPhotoGallery.vue`, `GiftPhoto.vue` (`fit`) |
| Add / make main / remove photos when editing | `GiftPhotoSet.vue`, `app/utils/gift-photo-plan.ts` (`saveGiftPhotos`), `gift-form.ts`, `gift-service.ts` (client) |
| Minimum 256×256; stretched without deforming to 512 / 1024 / 4096 | `GIFT_PHOTO_MIN_SIDE`, `photo-tiers.ts` (`listVariantSides`), `image-variants.ts`, `image-processing.ts` + `IMAGE_UPSCALE` (default on), `served-size.ts` / `photo-response.ts`, `image-preparation.ts`, migration (missing copies queued) |
| Upgrade 16.1.1 → 16.3 without breaking anything | additive migration, `released.json`, `tests/db/upgrade.sh` + `upgrade-fixture.sql`, `tests/unit/v16-3-photos-and-prices.test.ts` |
| Guides | `deleteme.deploy.md`, `deleteme.upgrade.md`, `deleteme.current_deployment.upgrade.md` |

## Message 32 — checklist

| Point of the request | Where it lives |
|---|---|
| Upgrade, not a new deployment | `016_02_upgrade.sql` (additive, one transaction; `tests/db/upgrade.sh`, `upgrade-fixture.sql`), `schema-compatibility.ts`, `bootstrap-upgrade.ts` + `bootstrap-file.ts` (`bootstrap.v16.json`), `legacy-network.ts` + `network-settings-service.ts` (`network_v16`; family config tested in `v16-family-network.test.ts`), `legacy-storage-upgrade.ts` + `storage-targets.ts` (copy, read-through, old bucket kept), `00.public-paths.ts` (16's health check), `server/routes/site/[file].get.ts` (16's `/site/` addresses), `deleteme_upgrade.md` |
| Credentials only in POST bodies, never in logs | Every form `method="post"` (`scripts/check-form-methods.mjs`), `server/routes/auth/index.post.ts` (no-JS sign-in), `00.credentials-in-url.ts`, `server/core/logging/redact.ts` |
| `/api-mia/1234` instead of a hard-coded `/api/v1`; `.env` overrides | API entries (`shared/network/api-bases.ts`), internal `/_api/v1` only for the app itself (`00.public-paths.ts`), `applyEnvironmentAddresses` (`.env` wins when it changes) |
| Session across hosts (LAN vs domains) | `session-queries.ts` (`createSessionHandoff`), `server/routes/auth/handoff.post.ts`, `app/utils/session-handoff.ts`, `findUnsharedSessionHosts` (warning) |
| Dev server problems, DevTools | `nuxt.config.ts` (devtools, `allowedHosts`, HMR port, no immutable dev files), `development-server.ts` (`DEV_BASIC_AUTH`), `sw.js.get.ts` (self-removing worker in dev), `registration-service.ts` (mail queued) |
| Production problems | `generate-icons.mjs` (blurred hero), `sw-template.txt` (maintenance identity, 504 `errors.offlineNoCopy`), `07.connectivity.client.ts`, `10.session-lifetime.client.ts`, `api-client.ts` |
| Photo sizes, progressive loading, offline cache | `shared/media/photo-tiers.ts`, `image-variants.ts` (+ background job), `progressive-image.ts`, `GiftPhoto.vue`, `GiftDetailModal.vue`, `ImageLightbox.vue`, `offline-photos.ts` + `11.offline-photos.client.ts`, `sw-template.txt` (`cacheFirstPhoto`, 1 GB / 365 days) |
| No automatic crop or enlargement; X / Y crop | `image-preparation.ts`, `crop-viewport.ts`, `PhotoCropper.vue`, `CropAxisSliders.vue` |
| Taken gift: limited edits | `shared/domain/claimed-gift-edits.ts`, `gift-service.ts`, `GiftFormModal.vue` |
| "Price I got it for" | `paid_amount` (migration), `reservation-service.ts`, `GiftGiverPanel.vue`, `ReservationTracking.vue` |
| Over the maximum with confirmation, never under the minimum | `money-pledge-service.ts`, `over-maximum.ts`, `GiftTakePanel.vue`, `MoneyPledgePanel.vue`, migration guards |
| Longer password-strength time | `app/utils/password/worker-pool.ts`, tuning (30 s warm / 120 s cold) |
| Hardware summary | `deleteme.md` §7 |

## Message 29 — checklist

| Point of the request | Where it lives |
|---|---|
| 1. Buttons go to localhost | `site-links.ts` (`findCanonicalOrigin`: first public address, https first; else the admin's remembered public address; else the old order), `shared/network/origins.ts` (`isPublicOrigin`, `findPreferredOrigin`), `admin-origin.ts` + `04.session.ts` (remembered from the admin's page loads), `network-settings-service.ts`; the mail page and the test answer show the address and warn when it is local |
| 2. No "view in browser" link in the test e-mail | On by default (`webViewEnabled`), at the site's address unless a public one is chosen (`resolveWebViewBase`); switch and address in `MailSenderFields.vue`; the test answer says whether it went with the message |
| 3. Light theme | `mail-styles.ts` (no dark variant, `color-scheme: light only`), `mail-html.ts` (light-only meta) |

## Message 28 — checklist

| Point of the request | Where it lives |
|---|---|
| 1. A rasterized SVG is kept, not rasterized again; use the PWA cache | `art-store.ts` (every drawing kept under `_art/` and listed in `store_files`); company cards from a site kept per look (`art-drawing.ts`), default account picture (`default-avatar.ts`), `/site/gift-default.webp` and `/site/avatar-default.webp` drawn once from their SVG (`derived-site-rasters.ts`) and precached by the worker; `adoptDrawnPicture` copies a drawn WebP to each gift without decoding it again |
| 2. The PWA cache has limits: housekeeping | `sw-template.txt`: each copy stamped with its save time; `housekeep()` on activation and at most every 10 min (400 photos / 30 d, 90 pages / 21 d, 300 API answers / 14 d; a third when over 250 MB or 70 % of the quota, or when a write is refused); `safePut` never breaks an answer |
| 3. Replace the gift SVG | Withdrawn by the owner (OVERRIDE): `gift-default.svg` unchanged |
| 4. Open each problem and read its log in a modal | `SystemAlertModal.vue` + `system-alert-detail.ts`; `GET /api/v1/admin/system/alerts/:fingerprint` (`problem-log-reader.ts`: every occurrence with 6 lines before and 3 after, current file and newest archives) |
| 5. Log on the CDN at a hidden UUID path, no redirect chain | `POST /api/v1/admin/system/logs` → `_logs/<uuid v4>.log` in the file store (`log-publication-service.ts`), served by `server/routes/cdn/_logs/[file].get.ts` (no-store, noindex, 24 h, replaced by a newer copy); `/logs/` (HTTP Basic) removed |
| 6. Every WebP lossy at 87 %, in the configs | `shared/config/webp.ts` (`WEBP`, `SHARP_WEBP_OPTIONS`): server photos, avatars, drawn cards, default pictures, browser encoder (`image-encoding.ts`: shrinks pixels, never quality), site backgrounds (`scripts/generate-icons.mjs`) |
| 7. Stability | Response headers no longer set after a streamed/HEAD answer (`01.bootstrap.ts`, `03.content-security.ts`); `experimental.asyncContext` (NUXT_E1001); `UV_THREADPOOL_SIZE=16` + `image-work.ts` (at most 4 + 1 sharp jobs); storage health checked in the background (`/api/v1/settings` never waits for it); one shared, time-limited database ping for health checks (`database-check.ts`); async log compression; independent clean-up steps; alert e-mail back-off after a refusal; *Mark as reviewed* fixed (32-character ids) |

## Messages 25 and 26 — checklist (16.0)

| Point of the request | Where it lives |
|---|---|
| New deployment, no compatibility | New `001_init` line; 13.x, 14.x and 15.x databases are refused with the reason (`schema-compatibility.ts`) |
| Category for gift cards configurable by the admin | `giftcard.category` field mode (off by default) in `shared/domain/gift-fields.ts`; `CategoryField.vue`; the `gifts_giftcard_fields` CHECK allows it |
| Gift card link required by default (required / optional / hidden) | `DEFAULT_GIFT_FIELD_MODES.giftcard.link = 'required'`; *Settings → Fields* |
| iPhone paste | `LinkInput.vue`: a *Paste* button on iPhone/iPad (Clipboard API, takes the first http(s) link of the text) |
| No picture box for money or gift cards | `GiftFormModal.vue` (photo box only for items); `hasKindPicture` refuses uploads for them |
| New base pictures, rasterized in the backend | `server/card-art/` (SVGs + OFL fonts), `card-template.ts`, `svg-text-outlines.ts`, `card-rasterizer.ts`, `shared-pictures.ts` (cached in the file store under `_art/`) |
| Generic card: the SVG without its logo layer, WebP with transparency | `composeGenericCard` (`card-composer.ts`) |
| Visit the site unless there is a captcha | `brand/safe-fetch.ts` (public addresses only, pinned, 80/443, limits), `brand/captcha-detection.ts`, `brand/brand-extractor.ts` |
| Base color = the logo's color | `brand/logo-candidates.ts` + `color-clusters.ts` (main color group of the logo); grey/white/black logos take the site's main color |
| Art layer in the site's colors, subdued, ≤ 50 % | `paintArt` / `fadeArt` (`card-recolor.ts`), `settleArt` removes it when the words would not read |
| Emblem → logo (favicon as fallback), rotated with the card | `brand/page-sources.ts` (logo ranking, icons, manifest), `logo-raster.ts` (outline), `card-logo-layer.ts` |
| Logotype → company name (≤ 15 characters), readable | `brand/brand-name.ts`, `truncateName`, `placeName` (outlined text in `sansBold`), `chooseInk` |
| Fallbacks per part; layer rules; never the template's emblem or text | `fillLogoLayer` (`card-logo-layer.ts`), `composeBrandCard` |
| Only pictures with real transparency | `findLogo` (alpha channel, ≥ 3 % transparent and ≥ 4 % solid pixels) |
| Yellow card → red ribbon | `isYellowish` + `turnGoldToRed` (`card-colors.ts`), `paintRibbonRed` |
| Outline on text and logo; shadows, reflections and ribbon kept | `chooseOutline`, `prepareLogo`; the other layers are never removed |
| Node libraries, modular, several methods per element | cheerio (SVG/HTML), culori (colors), opentype.js (text), sharp (raster); one module per element (see `server/modules/card-art/`) |
| Admin toggle; off → generic, on → brand where available | `cardBranding` setting, `GiftRulesFields.vue`, `reactToArtSettings` (re-queues every gift card; no new visits) |
| One by one in the file store and the database, on its own, nobody told | `gift_art` table, `art-worker.ts` (lease, pause between gifts), `art-drawing.ts` (new image, swap, delete the old one) |
| Replacements visible at once, caches replaced, reconnecting apps download them | New image id = new URL; `GET /api/v1/gifts/art-version` + `09.gift-art.client.ts` (every minute, every 4 s after saving, on reconnect) |
| "Keep me signed in" works | Ticked: persistent cookie renewed while used (`renewRememberedSession`). Not ticked: `session-lifetime.ts` (closing grace 60 s, idle 30 min), `POST /api/v1/auth/closing` (beacon), `10.session-lifetime.client.ts` (tabs answer each other, restored tab signed out) |
| The four test links of message 27 recognised | `www.arte59.cl/collections/…`, `www.dcshoes.cl/…`, `www.coloranimal.cl/shop/…`, `www.jansport.cl/…/p`: all four in the catalog and drawn with their logo (`giftcards-catalogo-prueba.png`); DC Shoes needed the larger header limit (`safe-fetch.ts`) |
| 100–300 known companies pre-loaded, recognised by domain or subdomain | `server/card-art/brands.json` (222 companies, 114 KB, no pictures), `brand-catalog.ts` (`findCatalogBrand`), list in `docs/BRANDS.md` |
| Icons + generator, themes adjusted for contrast, parameters kept, not generated again unless asked | `CardTheme` kept per company (`card-composer.ts` takes it as it is); logo read once per company (`catalog-logos.ts`, table `brand_logos`); one card per company (`catalog-pictures.ts`); admin switch *Use the catalog* (off = read the sites); `yarn brands:catalog` rebuilds it (`scripts/build-brand-catalog.ts`, `scripts/brand-catalog/companies.json`) |
| Install button and notice configurable separately | `installButton` / `installNotice` settings, `InstallSettingsFields.vue`, gates in `SiteMenu.vue`, `AccountMenu.vue`, `settings.vue`, `InstallHint.vue` |
| iPhone: Safari only, simplest bullet steps | `install-steps.ts` (`IOS_STEPS`, `IPADOS_STEPS`), texts in `install.ts` |

## Verified here

16.1: lint (ESLint, hidden characters, migrations, field marks), `vue-tsc`, 235 unit tests (new: image work limits,
WebP settings, log copy keys, problem log reader over a real log and archive, the service worker run in a sandbox
with an in-memory Cache API: limits, ages, quota, log copies), the database scenario and the 16.0 → 16.1 upgrade on
PostgreSQL 16, every SQL statement prepared against the migrated schema, a local server (HEAD `/favicon.ico` without
errors, a copy of the log published and read at its UUID, the problem window in WebKit and Chromium at 320 px and
1366 px without overflow or console errors, default pictures rasterized once and read back after a restart, 60 page
renders + 8 large avatar uploads at once with the health check under 300 ms) and the Docker stack (smoke,
integration and Selenium). See the final answer of message 28 for the numbers.

## Not verifiable here

1. Real phones: Safari's paste button and long-press menu, closing tabs and the installed app on iPhone/iPad and
   Android (Playwright's WebKit does not send the closing beacon when a tab is closed, only on navigation away), and
   each browser's real storage quota (the worker's housekeeping was run in a sandbox).
2. Every shop's site: they change, and some answer bots with a captcha or a wall (Ripley did here: generic card).
3. The family's real network (outbound 80/443 from the app to the shops' sites) and their proxy in front of the
   app: the `/logs/` redirect loop could not be reproduced here (it answered 401); `/logs/` no longer exists.
4. Their SMTP2GO account: the 550 refusal names the sender domain `regalos.familita.cl`, which SMTP2GO has not
   verified; the verified sender is `no-reply@mail.familita.cl` (*Administration → Mail*).

## Interpretations taken

- **Message 39 (16.6)**: "the initial budget" is the one number: initial budget + incomes − expenses not linked to a
  gift (those linked already count in the Christmas spend), and the Christmas spend comes out of it. A budget of 0
  does not count as "existing" in the migration (it showed as no budget). The old columns are emptied, not dropped
  (nothing else of the schema changes). "Who gives it to whom" covers reservations, contributions of money and extra
  gifts (giver → recipient). "As a giver" is how any member who has not reserved it sees it. The admin's edits skip the
  members' edit rules but not the protections of givers. The admin's edit form leaves the group of options as it is.
  Reserved names: the staff names and the admin's username, in any spelling; only new or changed names are checked.

- **Message 38 (16.5)**: "toggles to allow or block fields" became three choices per field (always / only while
  unreserved / never once saved) because "independent of whether it is reserved" needs both: allowed even when
  reserved, and blocked even when not. "Gifts, money and gift cards" = the three kinds, each with its own fields
  ("the size" = size, colour or model; "the site" = the shop and the link; the description = the notes). Marking as
  received stays always possible. "Never" still lets the photos of a gift just created go up (15 minutes). An option
  somebody chose cannot change group in any case (its givers chose it among those options), so that field offers
  only two choices. The background photo is shown "with little opacity and blur" but recognisable: a few pixels of
  blur and a veil of roughly 50–75 % depending on the theme.

- **Message 36 (16.4)**: "explore is always ordered by wish" removes the order selector (the API still accepts
  `sort`). "Icons act on hover" = their animation plays on mouse hover (the gear turns, the bell rings, the photo
  lifts, the menu button nudges); menus still open on click. The menu's "Notifications" opens the same panel as the
  bell (which now only shows with news); "Language" switches between the two languages in place, like the theme;
  "My list" and "About" were kept / added as the forgotten options. "The idea of pre-loading" (cut off in the
  message) is read as the pages opened again showing their kept copy at once and the photos' every size kept on the
  device. The 16 px profile copy is softened by a 1.5 px blur until the next size arrives. Sessions still end on an
  upgrade (a new deployment revokes them, as before); the sign-in form then says so.

- **"Rasterized once" (message 28)**: the server keeps every picture it draws from an SVG in the file store and
  reuses it after restarts; the browsers keep the WebP in the installed app's cache. The pictures shown many times
  in the browser (default gift and person) get a WebP twin; icons, the lights and the Lottie animations stay vector
  (they are small or animated).
- **"Log on the CDN under a UUID"**: a copy of the chosen file is made when the admin opens it (the log changes
  every second), served on the photo address (the app's own "CDN" path or host) under a random UUID v4, for 24 hours.
  The problem window reads its lines through the admin API (no copy needed).
- **"Every WebP at 87 %"**: also the browser's pre-upload encoding; a photo still too heavy is shrunk in pixels
  instead of lowering the quality. The site's backgrounds were re-encoded (they grow from 31/16/15 KB to
  116/58/71 KB).
- **"It falls constantly"**: nothing here crashed the process; the likely causes were requests stalled behind image
  work on Node's 4-thread pool, `/api/v1/settings` waiting for the S3 health check, and health checks queuing on the
  database pool (a proxy or orchestrator restarts an app whose health check times out). All three are fixed.

- **"Average color of the logo"**: the average of the logo's main color group (k-means in OKLab); a plain average
  mixes yellow, navy and white into beige. A logo that is only white, black or grey (made for a colored header)
  takes the site's main color instead.
- **Name**: what the site declares when it matches its address, otherwise the words of the title that name the
  address (lider.cl belongs to a group named otherwise). The *store* typed in the form is not used (a card without
  information shows no text).
- **Ink of the name**: the site's main color when it reads well on the card, otherwise light or dark (pure white or
  black on mid-tones).
- **Closing the page** = closing its last tab or the app; a reload or another open tab keeps the session (a minute
  of grace). Switching apps on a phone does not close anything; a page nobody kept open for 30 minutes does.
- **The sign-up step "Install the app"** stays (it is a step of the flow, not the button nor the notice).
- **The catalog carries no logo files**: logos are trademarks of each company, so the package keeps only the address
  of each logo on the company's own site and the server reads it once (it already read logos from the gift's link).
  The package grows by 114 KB instead of 2–100 MiB.
- **Companies whose site could not be read from here** (54 of 222: Zara, H&M, Nike, Starbucks…): those with
  well-known brand colors got them by hand; the rest keep the drawing's purple with their name. Their logo is
  tried from the server (another network may be let in); otherwise the card shows the name alone. Companies whose
  site showed someone else's logo, a campaign or an icon keep the name alone.