# Requests (history)

The project owner's requests in chronological order. They were written in Spanish; this file is an English
translation kept as close to the original wording as possible. Message 1 was reconstructed from the original
conversation; messages 3, 4 and 6 are full translations; messages 7 and 8 list every requirement of the v4 and v5
requests.

---

## Message 1 — original specification (v1)

Build a **family Christmas wish-list** stack:

- **Nuxt** as app + API; **PostgreSQL** and **S3** in `docker compose`; listening on **0.0.0.0:80** (every IP and domain).
- CRUDs: accounts, gifts and anything else needed.
- **Admin** with username/password defined in `.env`.
- Account request → the **admin approves or rejects**.
- E-mails: e-mail verification, request received, approved / rejected / blocked, block / unblock / deletion;
  **password reset**.
- **Immutable username**, only `[a-z_.-]`.
- "Every input must be sanitised in the client's POST, on reception by the server, when recovered from the database
  and in the response to the client's GETs."
- **JWT + bcrypt**.
- **Automatic dark/light theme** + persistent manual switch.
- **PWA** with an iOS icon and theme colour.
- The admin cannot block or delete itself; the admin can **require a user to change their password**.
- **Password policy**: ≥ 2 upper case, ≥ 2 lower case, ≥ 2 symbols, ≥ 2 digits **not consecutive** (`AAaa!!11` NO;
  `AAa1a!!1` YES; `AAa1a!!11` YES), 10–255 characters, no numeric sequences such as `123`. "Block odd symbols that can
  enable prompt injection, such as "`", '"', "'", "/", "\", etc. Don't tell the user which ones unless they type one;
  then tell them that symbol is not allowed in the password. It is very important to sanitise the password before
  the POST, then on the server, then when storing, then when recovering and when checking."
- **Dictionary of common passwords** (the admin is exempt).
- **Sign-up**: e-mail first → random code valid for **15 min**, at most **1 e-mail/min** per address or per page
  instance; then name, username, password, confirmation, e-mail confirmation, other data, **avatar** (front/back
  camera, file upload, PC/mobile, **crop**, WebP **256×256**).
- Mail through **SMTP2GO**, sender `no-reply@${domain}`.
- **Gifts**: photo (any format, **drag-and-drop anywhere**, WebP ≤ 2048×2048 **never distorted**, up/downscale, at
  least 512 per axis), name, price **in CLP without decimals, space as thousands separator**, link or known store,
  notes, more fields; **modals**.
- **SEO/OG/favicons/Apple icons** but **block robots/AI/LLMs**.
- Routes: `/auth`, `/me/username`; API at `/api/v1/*`; CDN at `/cdn/${username}/${pic}.webp`.
- Admin: **impersonate**, edit users/gifts.
- A **reserved gift cannot be edited** by its owner unless released.
- **Split a gift** through a no-reply e-mail with accept/reject.
- Two people cannot reserve the same gift (**error**). What is reserved **disappears for the others** and stays for
  whoever reserved it.
- **QR scanning** (Apple, PC, Android).
- **README**.
- **Minimal resources** for an Alpine host (1 vCore at 10 %, 64 MiB RAM, 64 MiB swap, 256 MiB disk).
- Prefer **yarn**.
- **Complete test suites**: static analysis, linters, unit, integration, **Selenium**.
- Minimal vulnerabilities. "Check every input and possible attack in terms of security. However, allow any domain
  or IP as host and CORS *."
- Family / private / non-commercial use.
- "Ask right after your delivery about improvements or anything else. Make suggestions."

## Message 2

> [Request interrupted by user] Continue from where you left off.

## Message 3 (v2, with an attached React project)

> 1. Continue. 2. Update, using this insecure React code as a concept. Apply the rules proposed before. 3. Add the
> possibility of splitting gifts. 4. Use confirmation through SMTP e-mail. The attached project is extremely insecure,
> with hard-coded credentials, every user has access to almost everything, there is no admin panel, there is almost
> nothing. It is bare-bones. The site must look modern and take advantage of glassmorphism. It needs PWA support for
> desktop and mobile.

## Message 4 (v3)

> The administrator must have its own panel. It must not be considered a normal "user". Nobody but a user can see
> people's lists or reserve/release gifts, or ask for them. Review security so that no user can access another.
> The administrator must always approve. Registration requests must generate an e-mail to the administrator. That
> e-mail must offer the options Go to the site, Approve account or Reject account. Every e-mail must be decorated with
> images requested from the CDN at a path for site assets. Every site asset must be stored on the CDN in its own path,
> not a user's. E-mails must also be decorated with CSS for the images. Have an adequate, complete, pretty message.
> Subjects must be coherent and consistent with the message. The site must not have text overflows, whatever the
> screen size. The site must be reactive and responsive. Available for Apple OSs, Windows, Linux, Android in every
> practical form. It must adapt to landscape and portrait on phones. On iPhone, the PWA icon must support auto, light,
> dark, liquid glass and tinted according to the operating system and preferences. Everything in Spanish for now, but
> keep ALL the strings in a separate ts file so that adding other languages is easy by changing only a variable that
> calls the ts dictionary in an es_CL file. Use the es_CL locale data, including addresses, dates, currencies, etc.,
> adjustable through the admin configuration and with a default set via env. For now the supported ones are only
> es_ES, es_CL, es_MX, en_US and en_GB. The language must be deduced from the system, falling back to es_CL. The
> currency is the same for every user and is only changed by the admin. A change by the admin means looking up the
> current exchange rate in a free public API and approximately converting every price. If the currency doesn't use
> decimals, as with CLP, they must not be shown. If it does, as with USD, they must be shown. The user can change
> language and locale from the configuration and a small globe at the top, between "Español" (ts file es_CL) with the
> flag of Spain, and "English", with the flag of the United Kingdom (the three-colour one with all the overlapping
> X's). The landing page must offer sign in and request an account. You can add more elements if you like. Keep
> everything strongly modular, in ts (no `any` unless there is no other option) + nuxt + tailwindcss. The allowed
> domains must be limitable in the .env. If no domains limit it, every domain and IP may call the frontend, the API
> and the CDN. Use a reverse proxy to coordinate everything inside the stack: node (nuxt) + postgres + s3 (?) +
> reverse proxy (nginx?). Font sizes must adjust **a little** if they don't fit on the device. Try to download
> everything you need now, so the site works on its own and doesn't depend on another server, CDN or source, to the
> point that it can be deployed on an air-gapped intranet without failing. The username cannot be changed. The
> person's name can. The profile photo can. The phone can. The password can, with e-mail confirmation. The e-mail
> can, with password confirmation and e-mail confirmation on the new and the old one. The admin can change every
> parameter of everyone, besides impersonating, and send an e-mail to change the password. The admin is the only one
> who does not depend on e-mail, since it configures the SMTP server. The admin must be fully able to reconfigure the
> mail server, the notifications that are sent, and a toggle for maintenance mode. If the site is under maintenance,
> every time a user tries to sign in an error message is shown, unless it is the admin. The admin only has its
> administration panels and profile. It is not seen as a user. It is not seen by users. It does not give or ask for
> gifts.

## Message 5 (hand-over package)

> Package: what you have · the deliveries · the files I've given you · a markdown with the prompts · a markdown with
> the detailed roadmap · a markdown with what you have done in detail so far · a markdown with what is left to finish
> this set of instructions and produce the final deliverable · an extra prompt.md with more details of a prompt that
> does at least what I'm after… so that I can attach it to another instance of the same chat with no extra context
> beyond "continue" and it knows what to do and how to finish.

## Message 6 (v3, continued from the package)

> 1. Continue based on the attachment in the zip as instructions and material, and the conversation history as some
> context. 2. Consider that this may or may not sit behind a reverse proxy. 3. I currently have unlimited hardware
> resources for the project. Afterwards give me a summary of my options for storage, swap, CPU, cores and allocated
> RAM, and why. 4. Make sure there are no hydration errors. 5. The page may be an SSR+SPA hybrid, but keep as much as
> possible in SSR.

## Message 7 (v4) — requirements

**Animation, design and devices**
- Lottie files for loading, menus, options and many gestures/events; CSS animations; animations supported on mobile
  and on browsers from 2015 on; readable on iPhone 13 mini and SE, low-resolution Android, PCs and 4K; impeccable
  UI/UX, professional and animated; responsive, adaptive and fluid; glazed glassmorphic design.
- A Christmas Lottie splash in the site and the PWA, in two phases: (1) a tree forms from nothing and holds a loading
  state until everything has loaded; (2) it disappears in a different way (not a fade) in ≤ 0.5 s and is removed; the
  background it covered goes from blurred to sharp while fading in over 1 s; then the site is enabled.
- Optional animations per device (accessibility), on by default; alt texts, aria, reading formats.
- Animated flip clock on the landing page counting down to 00:00 on 25 December in the `.env` locale.

**Platforms and PWA**
- Icons for Windows, Apple, Safari ("each has its own quirks"), Android and Linux; `/favicon.svg`, `/favicon.ico`,
  `/favicon.png`.
- Suggest installing the PWA with a button in the profile **only if it is not installed**.
- PWA asset storage with MD5 checks, replacing changed assets in the background.

**Privacy of givers**
- Never reveal who gives a gift (or who splits it) unless the person who reserved turns on a toggle (off by default)
  and confirms in a modal with a description and a timer. The admin can disable showing the giver.

**Architecture and resilience**
- Always keep an S3 fallback at `/cdn2/`.
- Frontend and backend with 1..n replicas per environment.
- A secondary internal "DB API" with priority resources performing the database transactions.
- A tertiary API copying the database transactions every 10 s, in order, to a secondary database; on error or
  inconsistency it pauses and immediately e-mails the admin (CSS e-mail, clear subject, details).
- Admin "total rollback" (backup → original); the admin can reset the backup by cloning the original.
- When the backup stalls or the original fails, tell users the system is unstable and recommend coming back later.
- Architecture as in the attached diagram (NginX, logs, S3, S3 backup, NUXT FRONTEND/API replicas, DB API, Main DB,
  Clone API, DB backup), improvable; robustness, resilience and rollback; a robust Docker architecture that restores
  stuck containers. Restructure the architecture with NO FAILURES, WITH BACKUPS and restore paths. Take care of the
  database.

**Accounts and administration**
- The admin creates accounts bypassing restrictions (only username + password required; null fields handled).
- The admin edits any user data except the username (the password only if the user has no e-mail); "the admin must
  choose".
- A user without e-mail can set an e-mail with only their password, and change their password with old + new.
- Any e-mail or password change forces a logout on every platform (invalidate JWTs).
- Blocked accounts: their reservations are released (and re-taken on unblock if nobody claimed them); their own gifts
  are hidden and reappear free; they disappear from others' budgets. Deleting an account cascades. Careful database
  maths and ordering.
- Admin username from `.env`, immutable; its password only via current / new / confirm; the admin is the only one who
  can break the password requirements; updating the admin password also updates the logs dialog.

**Gifts and money**
- Multi-invitee splits with percentage sliders showing the amount per person; never above 100 % (front and back).
- Per-person budget and personal finances (may go negative) with charts.
- Split invitations expire after 1–12 days, never later than 26 December.
- Photo capture with crop before upload (save / retake / cancel); store extra photo metadata (dates, MD5); image URIs
  authorised with session tokens.

**Site, mail and logs**
- Site name in Spanish and English and its description in `.env`; boolean `SITE_INDEXABLE` (default false; true → full
  SEO, expanded sitemap, `ai.txt`, `llms.txt` summary, `llms-full.txt` expanded, manifest…).
- `humans.txt` (technologies, MIT, author). *(Message 13: no personal domains or accounts in the code.)*
- "If you can't see this e-mail, click here" at the top of e-mails **only if configured in env or by the admin**, with
  the same message as HTML on the CDN.
- Rolling `.log`: 16 MiB, compress 8 MiB into `tar.gz`, keep 32; levels from `.env`. Logs served by a simple HTTP
  server with the browser's basic auth accepting only the **current** admin username/password.
- Default language and default locale in `.env`, documented.

**Code and documentation**
- Code, comments and documentation, all in English; README fully in English.
- A markdown on deploying directly on the system, with Docker Compose, on Debian bare metal and on Alpine bare metal.
- Extra future tables are fine.

## Message 8 — v5

Context: the owner tested v4 and attached the errors seen in the first deliveries (cgroup `pids.max`/`memory.max`
and CPU-range errors, `settings.value` NOT NULL with a null announcement, `NUXT_E1001` (`useCookie` after `await` in
a plugin), "Peer authentication failed" from the database health check, PgBouncer `unknown user/group pgbouncer`,
Vite PWA `injectManifest` errors, `MAIL_TRANSPORTS is not defined`, `A11Y_COOKIE is not defined`, a deadlock between
`changelog_attach_all` and `pg_dump`, `schema_migrations` missing on the backup, Firefox CSP "Missing
'unsafe-eval'", font "Glyph bbox was incorrect") and screenshots of the header (navigation wrapping letter by
letter, the header growing when the account/notification menus open, a huge header on mobile).

Requirements:
- Backward compatibility is not needed; deliver a new package. The deployment will be new.
- Assuming Ubuntu headless + Docker in a container or VM, state the requirements: absolute minimum, minimum, low,
  intermediate, recommended, high, overkill.
- Make sure the reported errors do not happen again.
- It may be deployed in a VM, an LXC, a nested container, a combination splitting the parts, or even different
  machines each with its own method.
- Approving an account directly from the e-mail does not work well. Choosing "approve" should not take me to the site.
- The menus do not scale well. Opening a menu must resize smoothly, not jump.
- The Lottie should be a little slower.
- Darken the background more and blur it more, so whatever happens behind while a page loads is hard to see.
- On phones things are too big; everything is misaligned or does not fit. Space on phones is premium: use it well,
  take care of the CSS. Sidebars may be used for more elements if simpler; not everything has to stay in the same
  place.
- On my iPhone there is no option to install it as a PWA.
- Remove CPU, RAM, pids and storage restrictions and limits, CPU distribution and anything related: they cause
  problems in LXC, some doubly nested computers or without special permissions; sometimes cgroup or AppArmor
  restrictions make it fail.
- Not compatible for now with Docker Swarm, Podman, Kubernetes or distributed databases; it may be extended in the
  far future, not now.
- The admin is the only one who may have passwords that break the rules, even "123", but must be warned which rules
  are being skipped.
- In `.env`, at least two example values per field: one easy and simple, the other complex and using every feature of
  the variable.
- Each deployment has a UUID or hash, independent of domain, IP, etc., unchanged across restarts, made of the Nuxt
  code + the database schema. If it changes, the PWA and browsers must discard their cache of the site, and JWTs and
  credentials are invalidated, since it is a new deployment.
- A user who is not signed in and opens a user's path, or one that does not belong to them: error 401 and a button to
  go back home.
- If the user ticked "remember me", pressing "sign in" on the landing goes straight to the user page without asking
  for credentials, unless they signed out; then "sign in" goes to the auth page again.
- Simplify the project again: 1 proxy, 1 app+api+backend Nuxt, 1 PostgreSQL database, 1 S3 CDN in the stack. No
  replicas, no backups, nothing like that.

## Message 9 — v5.1

Context: the owner deployed v5 and attached the proxy logs (`mkdir: can't create directory '/tmp/nginx/conf':
Permission denied`, restart loop) with the fix to apply (`chown -R nginx:nginx /tmp/nginx` in the Dockerfile, keeping
the container unprivileged), a list of passwords that must be rejected and the specification of the soft minimum.

Requirements:
- Fix the proxy as described.
- "Request an account" should contrast as much as "Sign in" (e.g. light grey in dark mode), keeping red for sign-in.
- There may be problems signing in with username + password.
- Do not use `@` for the username. The username belongs to its owner and nobody else should know it.
- Approving an account from the e-mail has delays or problems; it had to be approved from the panel anyway.
- New password rules: at least 2 different uppercase letters, 2 different lowercase letters, 2 different digits and
  2 different symbols, each pair NOT consecutive (in "1234" the digits are connected through the intermediate ones,
  so they do not count; repeats are fine but another different one is needed); accepted symbols
  ``!@#$%^& *()_+-=[]{};:'",.<>/?|`` (space included); must not start or end with a symbol nor start with an
  uppercase letter; 12 to 255 characters (only mention 12; mention 255 only when exceeded); cannot be the e-mail
  (only shown if typed). Lists of valid ("clearly", "moderate", "barely") and invalid examples were provided.
- Seven categories: extremely weak, very weak, low, medium, secure, highly secure, extremely secure; "medium" is the
  default minimum; 0–100 maps linearly onto them; a colour bar updated at most once per second.
- Soft minimum `S = Σ bᵢ·sᵢ·e^(−λ(sᵢ−s_min)) / Σ bᵢ·e^(−λ(sᵢ−s_min))`, λ = 0.035, over: @zxcvbn-ts/core (b = 1,
  with common/en/es-es/pt-br/fr packs and custom regional dictionaries, names, pet names, vocabulary), zxcvbn-ts
  (0.6), @chaisser/password-strength (0.4), fast-password-entropy (0.1), tai-password-strength (0.5), each
  normalised to 0–100; worker 06 the 1M common dictionary and worker 07 Pwned Passwords are blocking checks; a
  technical failure makes the result INCOMPLETE, never secure; the result reports S, complete/incomplete and
  accept/reject/pending. The server applies its own policy and never trusts a client S.
- Web Workers for the calculation, loaded only on `/auth/create` (and wherever a password is chosen), because of the
  weight of the heuristics and the dictionary.
- The JWT also carries non-essential data: role(s), permission(s), a uuid or equivalent, anything useful.
- Sign in at `/auth`, create or request an account at `/auth/create`.
- `.env` starts with the suggested λ; the admin edits it in a panel tab and tests passwords there; minimum category
  and active rules are editable too; everything is stored in the database.
- The dictionaries toggle covers the 1M list and Pwned Passwords; off by default (only rules and heuristics). With it
  on, a password in the dictionary is immediately "extremely weak" with the reason.
- The admin's passwords override all of this automatically (any password of at least 1 character), but the profile
  tab warns which rules it breaks.

## Message 10 — v6, full restructure

Attachment: a screenshot of the admin navigation with duplicated emojis ("🏠 📊 Summary", "🔐 🔐 Passwords").

- Technical debt keeps growing: restructure everything and test it. **No backward compatibility**; a new deployment
  from scratch (Ubuntu headless + Docker in a container, a VM or something more complex, together or split).
- Do not make the user or admin experience worse. Code rules: professional code; minimal but present in-code docs
  ("the code documents itself"); no single-letter names; functions carry a verb; code and docs in English (except
  i18n); no trainwrecks; no `any`; clear, specific interface contracts; SOLID where it applies, SRP above all; each
  function returns one value (it may be an interface); functions either do or change, not both; small, simple,
  decoupled, cohesive files; view / model / controller separation; proper CRUDs; logical SQL tables; impeccable error
  handling — first solve things internally, only then tell the user; notify when something fails; problems that cannot
  be solved e-mail the admin a short summary followed by the technical detail; remove dead code; no duplication;
  extensible and flexible.
- Add es_AR, fr_CA and fr_FR data (vocabulary, currencies, clothing sizes…). *(Withdrawn in message 12.)*
- Emojis appear duplicated. A `.txt` password dictionary must be uploadable. Halve the weight of
  `@chaisser/password-strength`. Replace the 15-minute lock with at most 30 seconds after 5 failures. Password changes
  are not recognised at once (one had to go home and sign in again).

## Message 11 — partial hand-over

Stop and package the work in progress with the prompts, a detailed roadmap, what was done, what is left and a prompt to
continue in a new conversation.

## Message 12 — v6, continued

- Continue from the hand-over package. The stack may or may not sit behind a reverse proxy.
- Hardware is unlimited: summarise the options for storage, swap, CPU, cores and RAM, and why.
- No hydration errors; SSR + SPA hybrid with as much as possible on the server. No backward compatibility.
- The owner's chain is modem → router → reverse proxy + TLS → reverse proxy → LXC → Docker, but the documentation must
  explain **every** case, not only that one. A `deleteme.md` with the steps for the owner's case, where only the
  deployment inside the LXC is missing.
- Password policy with quantities: per class an "active" toggle, a minimum, "may sit together" and "at least 2
  different"; members see only the simplest equivalent rules (examples: 5 together with 2 different → "At least 5
  uppercase letters with at least 2 different"; 0 → nothing; 1 → "At least 1 uppercase letter").
- Show only the information needed: an unsupported symbol is reported, the supported set is never listed.
- Phones still feel cramped: reduce margins and make room on small screens.
- **Override:** ignore es_AR, fr_CA and fr_FR for now; keep the locales that already existed, and make adding locales
  later easy through modular code.

## Message 13 — v7

Attachments: three iPhone screenshots (photo cropper with the zoom under the toolbar; the gift form and the home page
wider than the screen).

- No backward compatibility; a new deliverable and a fresh deployment; the whole architecture may change.
- Hardware tiers for Ubuntu headless + Docker in a container or VM: absolute minimum, minimum, low, intermediate,
  recommended, high, overkill.
- Safari/iOS (16–27) and other phone browsers: the site sometimes does not fit, elements are cut, things do not scale;
  space is premium; small phones and larger text sizes; real devices, not only Selenium; PWA stretching.
- Architecture back to its minimum: no replicas, load balancers, database backups or CDN.
- Every value, number and text in at least one configuration file.
- Extra data follows the `.env` locale.
- Password policy: per class switches and minimums (>0, default 2), "at least 2 different", "not all together",
  lambda slider, length 12–15, one checkbox per symbol (space and `&` allowed by default), heuristics as sliders with
  switches and a master switch (none → no bar), stored passwords never fail to sign in, Have I Been Pwned on, custom
  list off (upload first), 1M list off, lists master on, per-rule "tell upfront", dictionary messages (leaked n times /
  among the most common / common), dependent options greyed out, simple and compact for members, never list symbols.
- Blur on sub-menus and modal layers; darker, more blurred layer behind modals.
- No personal domains or accounts in the code; `.com` examples.
- Photos up to 4096×4096 without deforming, zoomable; tap opens a modal; a composable for Ctrl + wheel / pinch, drag,
  wheel and Shift + wheel.
- CRUDs and API: PATCH with only the changes.
- Lotties (animated, on tap/hover/always) over emojis, magical Christmas feel, without overdoing it; SVG as alternative.
- Admin alert e-mails: ≤ 24/day, ≤ 1/hour, accumulate during cooldown, count instances and list the first 5
  timestamps, plain words first then the technical error and a mini log, short, Christmas style with red markers,
  short subject "[site error] …", large text per error type, only after 1 hour of uptime (parameter) and with SMTP
  configured, deleted once sent, rolling when there are many, ≥ 90 % storage on any component counts.
- Keep logs of everything in the admin tab.
- The admin sets which gift-request fields are required, without breaking the database or the site (fallbacks).
- The admin sets the minimum data to create an account; names, surnames, username and password always required.
- Always protect the database. A generic Christmas gifting app, not only for families.
- Multiple hosts (`example.com,regalos.example.com,navidad.example.net`) and multiple hops of multiple proxies on
  several networks.
- Splitting a gift mentions registered users by photo and name, never by e-mail.
- Camera or photos previously denied: say clearly and briefly what cannot be done and how to fix it.

## Message 14 (v8) — 2026-11-25

- No backward compatibility, new deliverable, fresh deployment; the whole architecture may change.
- Requirements for Ubuntu headless + Docker in a container or VM: absolute minimum, minimum, low, intermediate,
  recommended, high, overkill.
- Review every database transaction in detail (order, NULLs, defaults, uniqueness, currency conversion…).
- Watch out for vulnerabilities in the Node dependencies.
- Keep `deleteme.md` simple, assuming an Alpine LXC with Docker already installed.
- Must NOT touch Proxmox cgroup or AppArmor policies — neither for this instance nor in general.
- Toggles: whether anyone knows who gives them what (default: nobody), whether anyone knows which gifts will be
  given (default: nobody). A gift claimed by someone else cannot be deleted by its creator until released.
- At the bottom, a section with the gifts people already committed to give ("claimed"); the owner never sees their
  own unless the admin allows it.
- Reminders by days left with admin-configurable values: ≤25 days 1 notification under a hidden minimum (≥8);
  ≤20 1 modal (8); 15 1 modal (7); 10 1 modal (7); 7 two modals (5: few options + consequences); ≤5 a warning, a modal
  and a modal saying gifts may not be obtainable without at least 4 options. A per-user "max n gift options" cancels
  the notices above it (max 5 and 3 options → only "at least 4").
- `.env` secrets generated randomly by themselves when not set; admin username and password required; the admin
  password has no restrictions. Remove unused `.env` variables and dead code.
- The API and the database ping each other; database down → e-mail the admin with its own counter (24/day, 1 hour
  apart), not reported as an unhandled error.
- A container whose only job is: sync the SMTP settings from the database (and when they change), ping the
  database, the API through every source (at least one must answer) and the frontend/app (at least one); each check
  up to 24 e-mails a day with a 1-hour cooldown, independently; active only 30 minutes after setup is complete.
- OG images and banners so sharing looks nice.
- Username allows digits `[0-9a-z_.-]`.
- Account request: photo, name, username and password required; phone recommended; "more details" translated and as
  the next step with the optional data.
- Replace emojis with static Lotties on most buttons, played on click/tap.
- `ENVIRONMENT=production` (case-insensitive, default) compiles and runs production; anything else runs Nuxt dev
  without compiling.
- Unique: e-mail and username when not null; the admin may create users without e-mail.
- During sign-up the data stays in the browser; POST only to check the username (0.3 s after the last keystroke, no
  listing of users), the e-mail, and the final data.
- Clicking the photo opens the profile; a gear opens: my list, install app, change language.
- Remove QR scanning.
- Admin: require account approval (default on), confirm e-mail with a code (default on), allow account creation
  (default on).

## Message 15 (v9) — 2026-11-26

- Accessibility everywhere: alt texts, aria labels, labels for fields, indicators for assistive technology on fields.
- Sign-up as an animated flow on phones and computers (a subtle horizontal slide for every transition until the
  account exists) with a dotted progress bar: "Create account" → e-mail page → dialog "is this the right e-mail?" →
  code (the dialog closes and the flow moves on; back button): 6 digits, one box each but behaving like a normal
  digits-only field; says the e-mail comes from the address set in `.env` (changeable by the admin) and where it was
  sent; the person can go back to fix the e-mail; 30 minutes; a new code silently invalidates the previous one; a new
  code every 2 minutes; on the last digit or a correct paste a right code moves on by itself; otherwise the validate
  button unlocks when every digit is in; a mismatch shows an error dialog and stops → given name (required) and family
  name (required by default, optional by the admin), "Next" only when valid → username, password and confirmation,
  back keeps the values → profile photo chosen or taken (front camera by default on phones), warning first about the
  camera / album / files permission; required by default, optional by the admin → phone (required by default) →
  birthday (optional by default) → likes and dislikes, highly recommended (blank asks whether to leave them blank,
  explaining it helps the givers; non-explicit Markdown) → shipping data (optional by default, required by the admin)
  → recommendation to install the web app (simple images or SVGs, else a list) while the request is sent to the admin
  in the background → wait for the admin's approval; an e-mail will tell → the home page with the first-visit loading
  animation.
- E-mail pictures may look broken: add fallbacks (SVG/CSS or similar) for blocked, missing or failed images.
- Approve/reject buttons carry the token and process with one click through the API, without opening the site;
  "View on the site" checks the session, else asks to sign in, then the pending profiles.
- The request e-mail includes as much as makes sense: username, names, address, request date, IP, device and agent.
- With several allowed hosts, "go to the site" goes to the first one.
- Gifts refer to the person's name, not the username. Trim person names and check they are valid; never trim
  passwords.
- Money gifts: the requester sets a minimum and a maximum; it appears among the unclaimed gifts; each giver moves a
  slider or types the amount (always within min–max); it can appear in the claimed list if the admin shows it (by
  default only free gifts are shown); it never disappears — each giver gets their own copy; releasing deletes only
  that copy; amounts are never subtracted (A asks 0–60 000; B gives 45 000, C and D still see 0–60 000; B changes to
  60 000 then 50 000; D cancels; the request is still there for C and D). A subtle but visible note: several people
  can give this, partly or fully.
- Always make clear to the requester that the gift is not guaranteed (a checkbox before creating it).
- Givers can add unsolicited gifts, for a member of the app or a third party, counted in their budget.


## Message 16 (v10) — 2026-11-26

- No backward compatibility; a new deliverable; a fresh deployment; the whole architecture may change.
- For Ubuntu headless + Docker (container or VM): requirements from absolutely minimal, minimal, low, intermediate,
  recommended and elevated to exaggerated.
- A first-run **setup flow for the administrator**, like the sign-up flow; the first user is the administrator.
- The site answers on any domain from anywhere; the API on the same host as the admin's setup, and the same for S3, at
  `/api` and `/cdn` for now (changeable later).
- First step: the locale of the whole program (sizes, measures, address style, special fields…), by default the one
  detected from the admin's device, else `en_GB`.
- Moved from `.env` to the setup: admin username, password, name and e-mail; the list of frontend domains (the first
  time everything from everywhere, with or without SSL, with or without reverse proxy + Docker), added one by one with
  a "+" (no comma-separated box); the API's domains (by default a copy of the frontend's + Docker; maybe different,
  inside Docker or on other servers with other public IPs and networks); the database (Docker's by default); the S3
  link, the same way; the SMTP server with every setting, hints in labels and dropdowns with SMTP2GO's values, then a
  sub-step that tests it after saving it in the database (different servers, security modes and ports); the default
  locale and language; reverse proxies for each part; every field defaulting to Docker's value but editable.
- PostgreSQL only (any server). Toggles, changeable later: registration open / on request / admin only (the frontend
  adapts); allowing to release a claimed gift (the button disappears otherwise); others that are practical.
- Keys and data for S3, mail, database, API, JWT…: random by default, editable; the base data too, assuming Docker.
- Each setup page notes, where it applies, not to change field X with Docker unless you know what you are doing
  (internal IPs and such, since Docker routes inside its own networks).
- No Podman, Docker Swarm (replicas) or Kubernetes for now.
- CORS configured automatically from all of the above (with Docker's subnets), then an editable field with the values,
  or `*`, or edited by hand.
- One database (account, pre-filled for Docker), one real Nuxt instance and one real S3 instance (any number of URLs).
- Paths for the users and their tabs, suggested `/me/${USERNAME}/`, matching each user's cookie or JWT; document other
  valid parameters in the setting itself (e.g. `/${UUID}/${USERNAME}/user/…`); the same for the API and CDN paths; all
  of them may be `/`.
- Session length, 3 days by default, up to 60. Other things worth moving.
- Once sizes, address and such are fixed, their structure does not change with the locale; values do, the language
  changes. Sizes are text (36, 32x34, XS).
- Example: AWS S3 or `cdn.dominio1.com` for storage, Postmark for mail with `mail.example.dominio2.com`,
  `app.bonito.com` for Nuxt — anything on the same base standard.
- Several possible APIs (allowed addresses): an ordered random fallback in each instance, assuming one database or
  several perfectly synchronised sharing credentials.
- Everything editable later in the settings, except the admin's username.
- `.env` keys left empty fill themselves and are kept in Docker's keys volume (to read them later); they can be filled
  again during the setup.
- When the countdown reaches zero it stays at zero for 24 hours with streamers, stars and snowflakes falling,
  celebrating Christmas; then it counts days and hours to the next year. Everything is kept. Claimed gifts are taken
  as given and discarded for the giver and the receiver, money included.

## Message 17 (v11) — 2026-11-26

- No backward compatibility; a new deliverable; a fresh deployment; the whole architecture may change.
- Requirements for Ubuntu headless + Docker (container or VM): absolutely minimal, minimal, low, intermediate,
  recommended, elevated, exaggerated.
- A default SVG avatar when the person has no photo, and a default SVG gift when the gift has no photo (both given
  as SVG in the message).
- Restructure and modularise everything; composables where they avoid repeating code; the same with layouts and
  templates, nested if needed.
- Security considerations not yet made.
- Remove dead code safely, without affecting the experience or any internal or external function of the latest version.
- Optional coverage tests, integration tests in a temporary Docker container and smoke tests, via yarn or scripts.
- Sanitise everything everywhere: in the frontend dynamically (handling the errors this causes), before the POST,
  in the Nuxt API on receipt, while processing, before the database transaction, at the database request, when
  sending to the client and when receiving after a GET.

## Message 18 (v12) — 2026-11-26

- The full text of message 16 sent again (setup flow for the administrator, everything from `.env` moved to the
  setup, Docker defaults and notes, CORS, paths, session length, fixed profile structure, the AWS S3 / Postmark /
  app.bonito.com example, API fallback, everything editable except the admin's username, keys in the keys volume,
  the 24-hour celebration and discarding claimed gifts and money), plus the hardware tiers and a new deliverable.
  Taken as: verify every point against the code, close what is missing, deliver v12.

## Message 19 (v13) — 2026-11-26

- No backward compatibility needed; a new deliverable on a new deployment; the architecture may change.
- Hardware requirements for Ubuntu headless + Docker in a container or VM: absolutely minimal, minimal, low,
  intermediate, recommended, elevated, exaggerated.
- A "remember me" checkbox at sign-in.
- Apple autofill through Touch ID / Face ID and the browser token, as different elements.
- The README shows deployment with Docker (`docker compose up`, perhaps after `docker compose build`), by parts with
  Dockerfiles on one server, the same on several servers, natively on one server, and segmented on several servers
  with one common database (no replicated databases or CDNs). Do not extend the documentation much.
- The locale is always inferred during the setup; the admin then adjusts it as the first step.
- After the first sign-in a person goes to their profile instead of home, to fill in their data.

## Message 20 (v13) — 2026-11-27

- Continue from the handoff; the site may or may not be behind a reverse proxy; summarise the storage, swap, CPU,
  cores and RAM worth allocating with unlimited hardware, and why.
- No hydration errors; SSR with SPA navigation, as much SSR as possible; PWA for iPhone and Android; nothing
  misaligned, the screen used without gaps, no overflow, no constant zooming.
- Compatibility with the deployed database, files and CDN is now required (an upgrade with permanent migrations).
- The computer camera must work on every device and system with a camera; the photo may be skipped (the default SVG
  is stored as a WebP); `*` on required fields and "(optional)" on the rest; some password symbols cannot be saved;
  fast-password-entropy cannot be switched on; take care of the blurs; centre with margins (on iPhone the site escapes
  right and bottom, forcing zoom-out; the web app must fit its margins on any screen); the optional-link toggle must
  apply to new entries; "to show and hide passwords use…" (cut); the layout breaks after a photo on phones
  (auto-zoom); the top lights are too fast on large screens.
- It must work as a PWA: store the Lottie files, Font Awesome, fonts, a base of the site and the landing, notices
  and error handling; keep gift and profile photos and the page format on the device; preload smartly; enable push
  notifications by themselves when the admin allows it; basic offline use (see what I claimed, browse older copies
  without changes); a subtle thin red bar when offline; cope with intermittent or poor connections.
- A migration check may be added. Remove every QR feature. Any administrator password is valid in the setup. Under
  budget there must be a constant notice: a marker on the settings or budget tab.

## Message 21 (v13) — 2026-11-27

- Change of plans: a new deployment on a new instance; fix what was asked. Compatibility and the upgrade are no
  longer needed: a complete upgrade to something new. (With a screenshot of the setup's field headings broken one
  letter per line.)

## Message 22 (v14) — 2026-11-27

- New deployment and instance; fix everything asked before; no compatibility needed.
- Basic fixes from 12.1 (sentence cut) with a screenshot of the admin's field headings one letter per line.
- A third kind of gift, the gift card (claimed once); every field of money and gift cards hidden / optional /
  required by the admin: money (name off → "Dinero", minimum optional at 0, maximum always required with an admin
  default, 0 ≤ min ≤ max with the currency symbol, description optional); gift card (name off → "Giftcard", company
  or shop required, description optional, amount range, link off).
- Money is "cloned" per giver (each once; it leaves their available list); a table of who gives whose money and how
  much.
- A tolerant database: the API checks rules after a settings change; highest amount of any gift (default CLP
  100 000 000), saved amounts stay valid until changed.
- Fixed pictures for money and gift cards from the given SVGs (WebP ~1024 px, no deformation, no margins).
- "(optional)" and the red asterisk everywhere; hidden fields never shown; short (3 s) instability notices that say
  whether the user's connection or the server fails.
- PWA: offline after 3 checks 3 s apart (admin settings), long red message folding into a bar, read-only browsing
  of everything, green on recovery then a notice and a full refresh; yellow slow-connection notice at most every
  5 min; stability problems only to the admin; maintenance like offline under a blue banner that pushes the page;
  every request confirmed by the server.
- `deleteme.md` for an Alpine LXC with Docker (ports 80/81/82), the user's addresses, both network architectures,
  DigitalOcean (Debian, certificate files, nginx, image from a registry, docker compose).
- Quantities for ordinary gifts (admin toggle; some or all; the 15-step case with the toggle switched off and on).


## Message 23 (v15) — 2026-11-27

- No backward compatibility in any sense (database, structure, S3 storage…): a new deployment from scratch.
- Alternatives for ordinary gifts (not money or gift cards): create a group of options or add a gift to one; it must
  be explicit that the person asks for ONE (1) of them. Before the "may or may not receive it" note, two radios with
  a short description: (a) part of a group of **options** (e.g. colors or models of a handbag) or (b) a single,
  independent gift (selected by default).
- Givers see the options' smaller photos inside the photo box; opening it shows every option to choose from. A
  multiplier on an option applies to the whole group (3x handbag: green, red, blue, brown). Multiple units enabled:
  1 red + 1 green by one person, 1 red by another, the 3 are complete and the gift closes. Disabled: one person
  chooses n elements until the collection is complete (1 green and 2 red). Very clear and simple, without
  overwhelming text or complicated options.
- Everything can be changed later from the admin panel except the locale set at the start (sizes, addresses…); the
  currency can still change, with automatic conversion of every gift, budget, expense, range, etc.

## Message 24 (v15) — 2026-11-28

- Continue.
- Mail leaves SMTP2GO, addy.io marks it forwarded, but it never reaches Gmail (not even spam) when addy.io is in
  between; directly to Gmail it arrives; it did with 12.1. Review how mail is sent and anything Gmail could block
  after addy.io.
- The previous version (with a fresh `docker compose up` log) shows "Sin conexión a internet… Reintentando solo…"
  while online, with the API on `api.*` at "/" and the photos on `cdn.*` at "/".

## Message 25 (v16) — 2026-11-28

- The category makes no sense for gift cards: configurable from the admin panel for gift cards.
- Gift card link: required by default (required / optional / hidden). On iPhone, long-press does not offer "Paste"
  (it takes tap, wait, tap): handle that small case.
- No picture box for gift cards or money. New base pictures for money and for gift cards (two SVGs), turned into WebP
  in the backend.
- Gift card personalisation, automatic, in the backend, modular, with Node libraries for SVG editing, site fetching
  and colors: no link or nothing found → the generic card (the SVG without its logo layer, WebP with transparency,
  like the photo); with a link (when the admin allows links) the backend visits the site unless it finds a captcha:
  base color = the logo's average color; the art variations recolored in the site's colors, subdued, at most 50 %
  opacity; the emblem replaced by the logo (favicon as fallback) rotated with the card; the logotype replaced by the
  company name (15 characters at most), readable and contrasting. Fallbacks for each part; only pictures with real
  transparency; a yellow card gets a red ribbon; outlines for text and logo; shadows, reflections and ribbon kept.
- Admin toggle for card colors (off: every card generic; on: with the company's look where available), processed one
  by one in the file store and the database, on its own, without messages to anyone; replacements visible as soon as
  ready, caches replaced, an installed app that reconnects downloads the changed pictures.
- "Keep me signed in" must work: ticked keeps the cookies; not ticked loses everything when the page closes (session
  closed, token invalidated).
- The constant install notice configurable from the admin panel: the install button and the notice, independently.
  iPhone: say it is Safari only, with the simplest possible steps in bullets.

## Message 26 (v16) — 2026-11-28

- Message 25 again, plus: no backward compatibility, it is a new deployment.
- Continue (after the interruption).

## Message 27 (v16) — 2026-11-28

- A short test: `arte59.cl/collections/…`, `dcshoes.cl/…`, `coloranimal.cl/shop/…`, `jansport.cl/…/p` must be
  recognised (their logos are on the page and the sites are not common ones).
- Pre-load the gift card bases of known companies (about 100 to 300 that sell gift cards in Chile or online, valid
  in Chile) so that their logo and theme need not be scraped: recognising the domain or subdomain is enough. With
  icons + generator (one 4K picture per company would weigh too much, even as WebP), themes already adjusted for
  contrast; the builder keeps the logo's and the name's parameters, the name's style and the base colors, not
  generated again unless the user asks. Logos + colors might take the package from 3.3 to 5 MiB; pictures or full
  SVGs per company would take 20–100 MiB.


## Message 28 (v16.1) — 2026-11-28

Two screenshots (the problem log; downloading the log: `/logs/` answers 301 to `/logs/` again and again) and an
SVG of a gift.

1. When an SVG is rasterized, the raster is kept: it is not rasterized again on every iteration. The PWA cache must
   be used.
2. That cache has limits: the web app must always do some housekeeping.
3. ~~Replace the gift SVG with the attached one.~~ (withdrawn by the owner: "OVERRIDE: remove instruction 3")
4. I must be able to open each problem and read its log right there, in a modal.
5. The log must be hosted on the CDN under a hidden path, a file UUID. Downloading it today goes through a chain of
   redirects.
6. Every WebP worked with uses lossy compression at 87 %, kept in the configs TS or its proper folder.
7. Fix stability in general, accumulated. It "falls" constantly. Make it robust and stable, in general.

Problems shown: `GET /explore: NUXT_E1001`; `HEAD /favicon.ico` and `GET /api/v1/password/dictionary/built-in`:
"Cannot set headers after they are sent to the client"; the mail server refusing the sender domain
`regalos.familita.cl` (550, not verified); `GET /api/v1/settings` taking 3 s.

## Message 29 (v16.1.1) — 2026-11-28

A screenshot of the test e-mail (dark, "tienes una cuenta en localhost") and three corrections:

1. The e-mails' buttons go to "localhost".
2. The test e-mail does not show the "view it in the browser" link.
3. The e-mail theme must be the light one.

## Message 30 (v17) — 2026-11-28

- Split the common bucket into four: **assets** (non-critical initial system files; `.env` default `/assets`; the
  only one not changeable in the setup; copied to S3 "in the build"; served at `/${assets}` during the setup and at
  `${prepath}/${assets}` after it), **profiles** (avatars), **gifts** (gift uploads and rasterized gift / gift card
  pictures) and **app** (everything else). The last three are created at the end of the setup from the admin's data
  and then fixed. All different, none `/`. Optional prepath (e.g. `/cdn/${BUCKET}`). Example: `.env` `/elementos` →
  `/elementos` during the setup → prepath `/descargables` → `/descargables/${BUCKET}` after it.
- The API is not hardcoded to `/` or `/api/v1`; neither is S3. Any host + path combination, several as backups. API
  entries in priority order (next one when one does not answer); S3/CDN keeps a random choice among explicit hosts.
  Check that the same values are not entered twice. Everything configurable in `.env`.
- deleteme.md hosts: app (path always `/`, only the host is chosen) `https://regalos.familita.cl:443`,
  `https://navidad.familita.cl:443`, `https://deseos.familita.cl:443`, `http://10.0.18.0/24:80`; API (fallback,
  path `/v17`) Docker's default `app:3000` ("not sure whether the path applies"), then
  `https://api.navidad.familita.cl:443/v17`; CDN (random, path `/`) `http://cdn.navidad.familita:443/{all buckets at root}`.
- CRITICAL, self-adjusting safeguards (not hardcoded): no username equal to a reserved path (from the build); a path
  changed after the setup must check no user has that name; no duplicated or overlapping paths on one domain (API vs
  bucket vs base); remove everything about Face ID / Touch ID / password managers; cover edge cases; Docker images
  must not grow much; S3 housekeeping when non-asset items are deleted.
- Allowed: cloning/deleting buckets, more containers, another architecture, configuring S3 after the setup.

## Message 31 (v17) — 2026-11-28

- "Consider this a new deployment. Zero backward compatibility required. Everything starts empty."
  **Overridden by message 32** (the release became 16.2.0, an in-place upgrade).

## Message 32 (16.2.0) — 2026-11-29

- Continue from the v17 hand-off; the site may or may not sit behind a reverse proxy; no hydration errors; as much as
  possible rendered on the server (universal SSR + SPA); a summary of storage, swap, CPU, cores and RAM to allocate
  given unlimited resources, and why.
- Nuxt DevTools outside production. Development: icons, background and blur missing; user creation, mail and setup
  stuck (F5); MIME type and `entry.js` import errors; cannot sign in; the dev server must accept any host.
- **CRITICAL: the user name and password were sent as URL variables.** They must never be visible to the user or to
  anyone intercepting the URL: they go in the POST body. Tokens never in logs.
- Production: heavily blurred, faint background; maintenance showed "private page" instead of the cached profile;
  **calls hard-coded to `/api/v1` although the path was changed to `/api-mia/1234`** — changing `.env` must override
  the saved value.
- **Compatibility is required: an upgrade (minor), not a major version.** `docker compose down`, pull the latest
  images, `docker compose up`: tables upgraded without losing information, the site must not fail, the database and
  S3 must not go down, nothing current may break and no configuration already made may change. Irreversible
  migrations are allowed as long as they do not break the database; no downgrade needed.
- Photos: lists ≤256 (assets 512), details ≤512 while ≤1024 loads, zoom keeps 1024 while ≤4096 loads, back to
  1024 / 256 when closed, everything cached (browser + PWA), only checking the server for updates; the server makes
  and stores the sizes of existing photos (S3 + database) during the transition. Never crop or enlarge on upload
  unless the user does; the editor starts at the original size with X and Y crop, zoom and displacement.
- A gift already taken: only description, size/model, priority and store editable (not photo, name, quantity).
- Every photo and asset cached for offline use, viewed or not.
- "Price I got it for" field, adjusting the real budget.
- Money and gift cards may exceed the maximum after a confirmation, never go below the minimum.
- Longer time limit for the browser's password-strength check.
- Detailed upgrade instructions in `deleteme_upgrade.md`.

## Message 33 (16.3.0) — 2026-11-29

- Stars must show from 2 up in every view, not only at 3.
- When adding an option to a group whose first element is a gift or a gift card, money must not be selectable.
- The background a bit more blurred where the browser supports it, and less opaque (less noticeable).
- A gift has a price and a price with discount; the discounted one is only enabled with a link. What counts in the
  giver's budget is the price, not the discounted one.
- **This is an upgrade: it must not break existing data or tables.** 16.1.1 must jump to it without breaking the
  database, the configuration or any feature, without redeploying: stop the server, update, start it again.
- Up to 7 photos per item: only the main one in the gift views; the details show a gallery like the attached
  screenshot (thumbnails beside the photo, arrows, expand); each thumbnail shows its photo; thumbnails only when there
  is more than one photo, the first being the main one. Photos can be added, made the main one and removed when
  editing, after the gift was created. Version 16.3.0 if the feature deserves it.
- Instructions: `deleteme.deploy.md` (new deployment), `deleteme.upgrade.md` (upgrade), and
  `deleteme.current_deployment.upgrade.md` (build the images in the Alpine LXC, push them to zot, pull them on
  DigitalOcean, upgrade), for the given `.env` and the default 16.1.1 compose files; the registry login is done.
- Added: the uploaded photo's minimum is 256×256 on both sides (it was 512×512 on each side, whatever the
  proportions); it is stretched without deforming up to 512×512, up to 1024×1024 and up to 4096×4096.

## Message 34 (16.3.1) — 2026-11-29

- 16.1.1 → 16.3.1 as an upgrade, compatible with the current database (or migrations that break nothing).
- The no-internet notice must appear only once, and the page must stay usable while it shows. The same in
  maintenance: interact, see details, my gifts, finances, etc., without changes until the connection is back.
- Hence always keep a downloaded copy of everything in the storage browsers give sites, especially PWAs.
- Again: an upgrade or a new deployment must both work; the three guides as before, for 16.3.0 → 16.3.1,
  16.1.1 → 16.3.1 and a new deployment.

## Message 35 (16.3.2) — 2026-11-29

- An alternative link with an alternative shop, both optional, for more places where the product can be found.
- Upgrade from 16.1.1 to 16.3.2 possible; nothing may break. Five documents.

## Message 36 (16.4.0) — 2026-11-30

- Upgradeable from 16.1.1 (production) without breaking anything; the database and the storage must not break (ids
  may differ between installations: nothing may assume them). Check the jump 16.1.1 → 16.4.0: down, update, up.
- After the upgrade, missing photo copies are made in the background. Profile photos get low-resolution WebP copies:
  16×16 first, then 64×64, then 256×256, each replacing the previous one when loaded. Every photo, every resolution,
  cached.
- The admin sees the version on the admin pages.
- 1 to 3 stars next to each gift; a group shows the maximum of its options, each option its own when opened. The
  same kind of icon for "second-hand is fine". The gifts one plans to give show both too. Plates ≈ 80 % opaque with
  strong blur, the symbol 100 %; width fits the stars; stars half-overlapped in the general views; the details stay
  as they are. Palette and contrast done properly (the paint sketches only show the idea).
- Explore always from most to least wanted; on ties, second-hand first.
- Visual fix: the buttons escape their bar. Icons act on hover (settings, profile, menu…).
- The settings menu: my name (not a button), install app, notifications, profile, theme «emoji» (cycles 💻 / ☀️ / 🌙
  in place and updates the top icon), language, sign out — separated (add any forgotten option).
- Confirmation dialog to change or remove the profile photo.
- Remembered sessions: a valid session goes straight to the user; none → the normal landing; an expired one → the
  sign-in page.
- More contrast between buttons: a subtle shadow. One star by default instead of two. The options count needs a more
  opaque, blurred fill. Cache more data: show cached data fast, then update the differences with a Lottie spinner.
- Three readmes (upgrade of the current DigitalOcean deployment, general upgrade, new deployment) and the matching
  `.env` (the censored keys stay censored). Remove sharing a list. The bell only when notifications are pending.
- Images `registry.familita.cl/christmas-gifts/$image:v16.4.0`. A new deployment must not be 16.1.1 plus upgrades
  internally, but the latest version directly, while still able to be an upgrade.

## Message 37 (16.4.1) — 2026-11-30

- Hotfix: with the site in maintenance the admin signed out and could not sign in again (only the admin may sign in
  during maintenance). As 16.4.1, upgradeable from 16.1.1, so that the admin can connect.
- The admin can also set an automatic maintenance timer: when it completes, the site goes back to normal.
- Nothing may break.

## Message 38 (16.5.0) — 2026-11-30

- 16.4.1 → 16.5.0, like the previous ones: an upgrade, not a replacement.
- The admin gets toggles to allow or block each field when adding gifts, money and gift cards. E.g.: let the user
  edit the photos or not, regardless of whether it is reserved; the price; the description; the size; the shop… all
  fields.
- Fix the blurred Christmas background: the initial photo was lost completely. Put it back with low opacity and blur;
  it has to be distinguishable.

## Message 39 (16.6.0) — 2026-11-30

- Like the previous ones, an upgrade (not a replacement), from 16.4.1 in production, without breaking anything.
- The admin gets a place in the side bar with every gift in a list like the options' (small photo and details): the
  usual details plus reserved / bought / under the tree / extra gift and, if reserved, from whom to whom, hidden
  behind a password-style eye until clicked. Clicking a gift shows it in detail, as a giver or as the person who asked.
- As the person who asked, the admin can edit any field manually, even if locked for them. The owner must not know
  (they may notice the new values). Givers get the notification exactly as now; it must never say the admin changed
  it. It must stay in the logs.
- Finances and budget are confusing: the budget stops being a user element; it is set at the start and goes to the
  initial balance in the finances, renamed "initial budget". Incomes and expenses (shipping, unexpected costs…, with an
  optional description) affect it: one number. Migration: if the budget exists, clear the initial balance and move the
  budget there; if only one exists, move it to the finances. Asked at account creation (optional by default), switchable
  between optional and required at any time; unset stays unset until the user writes one; it can always be changed.
- Finance bars per day, not per month.
- With several photos there is not enough room in the side column to show them on desktop.
- Must not break the database or the storage (ids may change); block reserved terms for users, gift names, etc. (a
  gift may not be called like the admin's username).

## Message 40 (16.6.1) — 2026-11-30

- The options of a collection (group) can be moved up or down by its owner, so whoever gives sees the same order when
  there are several options.
- Again an upgrade, not a redeploy.


## Message 41 (16.7.0) — 2026-11-30

- From 16.4.1 in production, as an upgrade that breaks neither the project nor the database ("a feature of comments"
  read as: the feature these comments describe).
- Export the whole database as a file (a busybox + light API sidecar, or Nuxt doing everything by itself). Automatic
  backups on a configurable schedule (daily, weekly or monthly at a time of day; default off, daily, 04:20 in the time
  zone the user set) and manual backups at any time, whether automatic ones are on or not.
- During a backup the server goes into maintenance for 5 minutes or until it ends, whichever comes first; the admin's
  progress bar must be seen and work during maintenance. One single bar, moving in proportion to the real work of
  every step: progress bar in a new admin tab → stop the database transactions → `backup_completo_<timestamp to the
  second>.sql` (like pg_dumpall) → zip at level 9 → saved in a new bucket `bak` as
  `<db>_v<app version>_<URL-friendly timestamp to the second>.zip` → cache the URL → unfreeze → continue the
  transactions → save the URL in the database → a table of every backup with its version.
- The same for restoring: only a backup that matches the current app version (not by its name alone), from S3 or
  uploaded from the computer; metadata inside the zip. The S3 buckets (all but `bak`) go into the same zip, so the site
  can be taken back to any point in time of the same version.
- Maintenance slider every 10 minutes, up to 2 days; the blue bar shows the time left.
- An "image not found" picture (designed here: light, slightly abstract, showing what should be there and that the
  photo was lost) whenever the server cannot find a stored image in S3; the server checks the image is in S3 before
  sending the site to the client.
- Be very careful never to fall into a loop or a deadlock that leaves the site offline for good during a backup, nor if
  the connection with the admin is lost; a corrupt, failed or erroring backup simply does not complete. The only case
  where the admin cannot sign in again after signing out (the transactions must be paused).
- Table: download, restore (one confirmation, one asking whether to back up first, one warning); restore disabled for
  incompatible backups. Changing backup makes a temporary backup; a backup that cannot be restored goes back to it.
  The site must never die nor stay blocked forever. While the admin is signed in, a log of the backup (or restore)
  shows everything that happens.
- As an upgrade, not a redeploy, yet deployable for the first time too. Must not break the database or the storage
  (ids may change); block new key terms (a new gift may not be called "bak" since the bucket is called "bak"). The
  database is fragile: check everything before, during and after every stage of the backup, the upgrade and the
  restore.

## Message 42 (16.8.0) — 2026-12-01

- The same compatible upgrade, 16.7.0 → 16.8.0.
- "I must be able to change a group gift": several elements in one gift, with several links. Example: a mechanical
  pencil, leads and an eraser — each alone is not much use, together they are.
- Options nested inside a group: *Pencil (A or B) + C + D + (E or F)*, where the giver chooses *n* options of A or B
  and *m* options of E or F, while C and D are included whatever is chosen. At least one A or B and at least one E or F.

## Message 43 (16.9.0) — 2026-12-01

- "Does the project consider *(5 × (A) or 3 × (B or C)) + D + E + (1 × H or 1 × F)*?" — then one would give *(5 × A or
  3 × (summed between B and C)) + D + E + (H or F)*.
- The same compatible upgrade, 16.7.0 → 16.9.0.
- Such a gift carries a special marker saying it is a **combined gift**, both in the small list (an icon) and in the
  large view (with details). The giver chooses what they will buy and those things are added to a group in their list.
  Prices or price ranges are added up. It must be very clear what happens: in their shopping view (partial state per
  element), in their list of things they will give, etc.
- The admin can send custom e-mails to specific members (one or several): at most 5 in a moving window of 2 days
  counted every 6 hours, **per person** — if A got their 5 and B got 3, B still gets it and their count goes to 4.
  Separate counters, in time and per mail.
- A **recommended** mode for fields (hidden | optional | recommended | required) that warns with a modal when left
  empty; it goes to the event list.
- The notification icon must be much more eye-catching when there is something (Lottie, dot, size…).
- Members start with normal notifications **and push** on by default on every device, page and installation.
- If a gift has recommended fields left empty, **one** modal with all of them, **once per gift**, saying that filling
  them would make the product easier to find; accept, or go back and complete. A photo counts as one.
- Optionally, e-mails (at most one a day) with the reminder messages when a list lacks the recommended number of gifts
  for that date — always a recommendation, suggesting options; it must say one may or may not receive anything from
  the list (nothing, all of it or more), but having at least *n* different elements now helps as suggestions or ideas.
  This applies unless the member set it in their profile.
- At sign-up the phone must be **unique** in the database: rebuild the table or make it unique; where that cannot be
  (unique allowing nulls), the first account keeps its phone and the others become null. New accounts must be checked
  for it.
- A member may be **authorised by the admin to send ONE e-mail** to another person so they create an account and join
  the group.
- Uploading a photo must be clear (even though the box says click, drag or paste a photo).
- The disclaimer when asking for a gift must be even more visible: one will not necessarily receive it; it is only a
  guide to what one would like.
- Backups must allow making a backup on one server, loading it on another and doing the equivalent of a machine
  move, **with the JWT keys, the container keys and everything**.
- After registering an account, a clear notice (accepted once): there is no guarantee the list will be fulfilled to
  the letter; the site is only a guide.
- Reminder: the budget moves from the user to the finances; it starts from a value and what is still available
  changes with additional incomes and with expenses.
- A photo may be recommended per gift (the main one); never more than one photo recommended per gift.
- For a pack, photos are shown much like options are.
- **Do not affect the database negatively; everything must work the same or better; the site must not fail; the
  database and S3 must not go down when the containers are brought up again. Applying the upgrade must not break
  anything.**

## Message 44 (16.10.0) — 2026-12-01

- Assuming 16.9.0 works and 16.7.0 → 16.9.0 migrates without losing data: as an upgrade, add useful basic information
  to the Home tab, and add a **simplified version between Explore and Home**, like the attached picture ("Mi lista de
  regalos": the budget with total spent and what is left and "Edit budget"; "Things I would like (no guarantee I will
  get them)" with photo, name, description, place, link, price, edit and delete and "Add gift"; "Requested gifts I plan
  to give" with who wants it, name, estimated price, delete and "Choose a gift"; "Extra gifts" with photo, recipient,
  name, description, place, link, price, edit and delete and "Add an extra gift").
- A button on the Home tab that leads to that summary table.
- It must have its own Lottie and an animation on top, and respect the style of the rest of the site in every aspect.

## Message 45 (16.10.1) — 2026-12-01

- 16.10.1 upgrade: improve the settings. There are too many line breaks (the attached screenshot: the field modes of the
  three kinds of gift in three narrow columns, with "Oculto", "Opcional", "Recomendado" and "Obligatorio" broken inside
  the word).
- Split the settings into several small groups instead of one huge one.

## Message 46 (16.10.2) — 2026-12-02

- 16.10.2 upgrade: the photos blink while they change resolution. Do it like this basic example: load photo 1 (low
  res) at 100% opacity; load photo 2 (mid res) in the background at 0% opacity; fade it in quickly on top of the low
  res one; at 100% opacity, remove the low res layer below; load photo 3 (high res) at 0% on top of the mid res one;
  fade it in quickly; at 100%, remove the mid res one. Each one starts loading only when the previous one finished,
  **unless it is already loaded or in the cache**.
- For the zoomed view of a gift: 64×64, 128×128, 256×256, 512×512, 1024×1024, 4096×4096.
- Take the chance to make the minimum required to upload a photo a slider from 32×32 to 8192×8192 (with a lot of
  resolution, the server scales it down to match).

## Message 47 (16.10.3) — 2026-12-02

- 16.10.3 upgrade. When adding the second optional element of a combined gift, the element was duplicated (attached
  screenshots: "Elige 1 de 3" with the same "Portaminas 0.9mm · $6 990" twice, and the form's "Portaminas
  (4 elementos)").
- If nobody has taken it yet, it must let me delete parts of a combined gift.
- Added while working: within the same part of a combined gift it must let me reorder the sub-parts (of the same group).

## Message 48 (16.11.0) — 2026-12-02

- When clicking (which is different from a tap on a phone) outside the modal, there must be an invisible margin where
  it does not close. In the current one, as long as I stay in the red zone with the clicks the modal does not close.
  There must be an invisible "protected" zone so that if I click there the modal does not close automatically. The X
  or Esc always close the modal (attached screenshot: red = the modal, orange = the protected band around it).
- The modal must close "animated": a transition where both layers quickly (but not too quickly) lower their opacity
  and disappear ending at 0 %, the modal and the semi-transparent blur.
- Right now it always tries to load the HD photo. However fast it turns out, it must always go through the loading
  sequence from low res up to the corresponding resolution. Rendering the 4096×4096 version immediately takes too
  long.
- The favicon and icons in general, including the PWA web app (if it has not been installed), must change, with a
  small gear at the bottom right overlaid, if I am in admin mode with a session started.
- The summary must show:
  - Remove "Mi lista de regalos" with the "Hola ${usuario}…" message.
  - Budget, as is, and spending. Leave that part there.
  - Add "Por regalar" (to give). Ordered by priority. With photo, status, quantity, etc.
  - Then continue with "Cosas que quiero". Change it: groups must be seen as groups, whether options or sets.
    Ordered by priority.
  - Remove the "Regalos solicitados que planeo regalar" part (with photo, status, quantity, etc.).
  - Extra gifts: same story of detail + recipient, as it is.

## Message 49 (16.11.1) — 2026-12-02

- Hotfix 16.11.1 (written "6.11.1"): the options must appear with name, creation date and photo, both for the group
  of options and for the group of things that go as a pack (attached screenshot: the combined gift's editor, where
  two options are both just "Portaminas 0.9mm").

## Message 50 (16.11.1, same release as message 49) — 2026-12-02

Next patch, 16.11.0 → 16.11.1:

- Medium: the pack of items (combined gift) must allow optional items, i.e. (A or B) + C + (maybe D if they want to
  give it to me, or maybe E if they want to give it to me) + (F or G).
- Critical: prevent unexpected sign-outs with F5, reload or equivalent, also when going from online to offline or the
  other way round. The same applies to maintenance.
- Critical: prevent the tree Lottie from showing several times. In the worst case, if the page takes very long to
  load, it must pause near the last frame where the tree is still visible before it starts to disappear.
- Critical: check for unjustified invalidation of sessions.
- High: the calculation of my requests must be by ranges, not adding up every option.
- High: sessions are independent and synchronised on each device. Signing out on one does not mean signing out on
  another. The "sign out on every device" button in the profile must still be available.
- Medium: keep usability, accessibility, SEO with optional discoverability, optional access for AI crawlers.
- Mandatory at the end: test everything.
- Mandatory at the end: package and deliver as an upgrade.
- "IT IS AN UPGRADE. IT MUST MODIFY THE DATABASE IF NEEDED, BUT NEVER BREAK IT. IT MUST BE POSSIBLE BOTH TO DEPLOY A
  NEW INSTANCE AND TO UPGRADE A CURRENT ONE."
- (Added while working) Photos must load little by little; right now the highest resolution loads slowly.


## Message 51 (16.11.2) — 2026-12-02

16.11.0 → 16.11.2 (includes all of 16.11.1):

- Make the photos show fast on the client first, no matter how. They load slowly and vertically (from the top down)
  in the small view. It must always load at least an extra-fast preview first. In the PWA: cache, then the internet.
  "I think it is a Nuxt implementation error."

## Message 52 (16.12.0) — 2026-12-02

(With a diagram: now Garage S3 ↔ Nuxt ↔ nginx ↔ client, "downloads go through Nuxt before reaching the client; they
are passed in pieces; the API passes the file little by little and checks the token"; new: Nuxt ↔ Garage for writing,
and nginx ↔ Garage directly for downloads, "downloads go without checks or encryption straight to the client; send
the content quickly".)

- Analyse the project in detail, find the bottleneck and fix it as an upgrade. It may be something bigger or need
  container changes. Downloading things from S3 takes a long time: only the 40 MB backup .zip takes more than a minute.
- V16.12.0: send the Garage S3 link directly (of the established site). Security is no longer needed. As in the image.
- Anyone with the path to the CDN must be able to download directly from the CDN. It must not go through Node
  unnecessarily.
- IT MUST BE AN UPGRADE, NOT A RE-DEPLOY: done with a build and an up, compatible with everything current, the same
  way as always. No breaking changes, but one-way.

## Message 53 (16.13.0) — 2026-12-02

(With a screenshot of the enlarged photo: a picture with transparent background over the dark stage.) 16.11.2 →
16.13.0, an upgrade:

1. Carefully check every container so nothing fails in 16.12.0/16.12.1, that the part of the database still in use is
   not damaged, and that new parts have correct migrations. Very important: a failure could take the site down or do
   irreparable damage.
2. A picture without background: in dark mode a dark color at high opacity and strong blur behind it; in light mode
   its equivalent (e.g. the standard dark background color, 85 % opacity, lots of blur), adapting elegantly to the
   theme.
3. A button to draw over the photo before generating the one that is sent (8192 image + drawing in high resolution;
   the pen turns it into high resolution automatically).
4. Edit a photo already uploaded (if the admin allows editing / replacing / removing photos after creating, and after
   somebody took it): pen, quarter turns both ways and mirror. Mode 1, a downloaded photo: download 4096 → expand to
   8192 locally → turn / draw → upload the edited photo for the server's smaller copies. Mode 2, optional, a photo
   being uploaded (any, not only the main one): upload → scale to 8192 while editing → turn / draw → upload.
5. The pen has a variable width and a small choice of 8 colors.
6. An eraser for what I drew and do not want.
7. Lottie or CSS whenever a picture loads: something that turns nicely is enough.
8. A reset button to the photo's original state inside the editing menu.
9. Use a crop and a zoom tool: no sliders for the crop, and zoom for the zoom.
10. A photo must not load slowly from the top down in HD. In every place (profile, thumbnail, small view, large view,
    …) it loads by parts and is replaced by the next larger size only once that one is loaded; then the smaller one
    is removed.
11. Editing photos and gifts is disabled offline and in maintenance.
12. When maintenance starts it must let me browse; at the next check of the server the messages are set and only local
    data is used, practically as without internet. Only the admin can work. No "Sign out" button. Let me work from
    the cache.
13. Try to download passively the cache of the whole site: every picture in every size, even those not seen. What is
    seen first, the rest next, so the app is always available without internet from the cache, at least for a while,
    even after F5 or a reload.
14. In maintenance, a reload or switching tabs forces an extra check to know whether the connection is back or
    maintenance ended.
15. Keep the more frequent checks both offline and in maintenance.

Free to change the architecture, structure and code as long as it works. BE VERY CAREFUL WITH THE DATABASE: IT IS
FRAGILE AND CAN BE DAMAGED IRREVERSIBLY.

## Message 54 (16.13.1) — 2026-12-03

(With the audit of 16.13.0's `package.json` and `yarn.lock`: 2 packages, 20 advisories — `cross-spawn` 7.0.6, 1
critical; `tar` 7.5.23, 19 high — both through `nuxt`.) A NON BREAKING UPDATE, like the previous ones, 16.13 →
16.13.1: update packages or use working alternatives so that no package of the production tree has vulnerabilities
or depends on vulnerable ones. Direct packages: no vulnerability of any kind (critical, high, medium, low) in the
version used. Dependencies: at most low ones. Only production matters; development may have some (not preferred).
If it cannot be done without hurting the experience on phones and computers, minimise the damage: fewest vulnerable
packages and everything up to date — above all Nitro (part of Nuxt), Vercel's tracer (a Nuxt dependency), etc. No
loss of performance or UI/UX, no broken database or architecture between containers; probably only the Nuxt
container changes. Also review the linter and keep the code clean. Be careful with the database.

Follow-up the same night: continue mitigating, and add the restructuring of two reviews of 16.13.0 — a clean code
review (names, functions, comments, format, error handling, tests, emergence, concurrency, heuristics) and a design
patterns review (the photo editor's Memento, the cache that revalidates in the background, idempotent writes). AN
UPGRADE: IT MUST NOT BREAK THE CURRENT DEPLOYMENT IN USABILITY, EXPERIENCE OR REAL DATA.

## Message 55 (16.14.0) — 2026-12-05

(With the flowchart of the request, sketches of its screens, the PDF of the project's current state, 16.13.0 and
16.13.1-hotfix-4, and the production backup.) Take the last conversation as context, and the PDF as the project's
current development. We are in a phase of non-breaking upgrades only. Nothing may "break" what exists when updating.
The update may be irreversible, but everything, the database included, must keep working. Permanent migrations are
allowed, but the production deployment must not be lost. Database access: user `gifts`, database `christmas_gifts`
(password given).

Current goal: make adding a gift easier, ideally without changing the database's overall system. Just as the setup
goes by steps, choosing a gift should go by steps too, adding that a group may also hold money (up to once) and gift
cards, and the same for each subgroup of a pack. Like the setup's dots, this one has dots too, except that they adjust
dynamically to the route chosen in each case. Editing is fine as it is for now. There may be missing restrictions and
fields to change in the admin panel. The flowchart's description is pasted; photos of how the steps could look are
attached; adapt them to the app's palettes and styles. Do not make too many steps: the user wants something quick —
if two small menus or steps can become one medium one to save a step, do it. A vague idea of the site's look is
attached too, but the dots must always be joined by the line. There must be toggles in the admin panel deciding what
is required, optional, recommended or not shown to the user. If a step is not shown at all, it does not count in the
progress bar and Next skips it.

## Message 56 (16.14.1) — 2026-12-05

1. Isn't there a way to reduce **slightly** the number of steps in exchange for **slightly** bigger steps for pack
   gifts? There are points where changing step does become critical, but not always. If not, "don't force it".
2. Pack or options gifts must look like 1 to the user. If a user asks for 3 options among 15, a complex pack, 1 gift
   and money, then the system — for the e-mails, the notices and the gift counts — must show 4 (money + simple +
   options + pack), not the sum of the options. If I add another pack of 64513 options, a 5th gift is added to the
   count.

