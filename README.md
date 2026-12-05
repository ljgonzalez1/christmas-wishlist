# 🎄 Christmas Gift List

![banner](assets/banner.png)

A self-hosted Christmas gift-list web application for families and private groups. Create wishlists, discover what others would like, coordinate gifts without spoiling surprises, and keep track of holiday spending.

## Features

- Wishlists with gifts, gift cards, money requests, alternative options and gift packs.
- Guided gift creation with priorities, photos, prices and store links.
- Gift reservations, shared purchases and split contributions.
- Personal budgets, spending records and gift summaries.
- Installable Progressive Web App (PWA) with offline support and push notifications.
- Light and dark themes, with English and Spanish localization.
- Administration panel for users, invitations, permissions, site settings, backups and system monitoring.

## Requirements

Before starting, make sure you have:

- Docker Engine and Docker Compose v2.
- Git, if cloning the repository.
- An accessible SMTP server or email delivery service (e.g. SMTP2GO, Brevo, Amazon SES or Gmail).
- SMTP connection details: hostname, port, encryption method, credentials (if required) and an authorized sender email address.
- For public deployments, a domain and an HTTPS reverse proxy are recommended.

PostgreSQL and S3-compatible object storage are included in the default Docker Compose stack. No separate installation is required.

## Quick setup

### 1. Clone and configure

```sh
git clone https://github.com/ljgonzalez1/christmas-wishlist
cd christmas-wishlist
cp .env.example .env
```

Creating `.env` is optional. A standard Docker installation works with the built-in defaults. Edit it only if you need to customize the deployment.

| Field                      | Required | Default value                | Description                          |
|----------------------------|:--------:|------------------------------|--------------------------------------|
| `ENVIRONMENT`              |    ❌    | `production`                 | Application build mode.              |
| `HTTP_BIND`                |    ❌    | `0.0.0.0`                    | HTTP listening address on the host.  |
| `HTTP_PORT`                |    ❌    | `80`                         | Published HTTP port.                 |
| `POSTGRES_USER`            |    ❌    | `lista`                      | Bundled database user.               |
| `POSTGRES_DB`              |    ❌    | `lista`                      | Bundled database name.               |
| `POSTGRES_PASSWORD`        |    ❌    | Auto-generated               | Bundled database password.           |
| `STORAGE_DRIVER`           |    ❌    | `s3`                         | S3-compatible or local file storage. |
| `STORAGE_ENDPOINT`         |    ❌    | `http://storage:3900`        | Bundled S3 endpoint.                 |
| `STORAGE_REGION`           |    ❌    | `garage`                     | S3 region.                           |
| `STORAGE_ACCESS_KEY`       |    ❌    | Auto-generated               | Bundled S3 access key.               |
| `STORAGE_SECRET_KEY`       |    ❌    | Auto-generated               | Bundled S3 secret key.               |
| `STORAGE_FORCE_PATH_STYLE` |    ❌    | `true`                       | Use path-style S3 addressing.        |
| `STORAGE_DIRECTORY`        |    ❌    | `/data/files`                | Directory for local file storage.    |
| `STORAGE_BUCKET_ASSETS`    |    ❌    | `assets`                     | System assets bucket.                |
| `STORAGE_BUCKET_PROFILES`  |    ❌    | `profiles`                   | Profile files bucket.                |
| `STORAGE_BUCKET_GIFTS`     |    ❌    | `gifts`                      | Gift files bucket.                   |
| `STORAGE_BUCKET_APP`       |    ❌    | `app`                        | Application files bucket.            |
| `SITE_HOSTS`               |    ❌    | Setup request origin and `*` | Allowed website hosts.               |
| `API_ENTRIES`              |    ❌    | `/api`                       | API addresses in priority order.     |
| `CDN_ENTRIES`              |    ❌    | `/cdn`                       | File delivery addresses.             |
| `JWT_SECRET`               |    ❌    | Auto-generated               | Token signing secret.                |
| `PASSWORD_PEPPER`          |    ❌    | Auto-generated               | Password hashing secret.             |
| `SETTINGS_KEY`             |    ❌    | Auto-generated               | Settings encryption key.             |

These are the main deployment settings. See [`.env.example`](.env.example) for the complete list, including optional ports, backups, performance tuning and logging. Custom database and storage credentials may be necessary when using external services. SMTP and administrator credentials are configured in the browser, not in `.env`.

### 2. Start the services

```sh
docker compose up -d --build
```

### 3. Retrieve the setup code

```sh
docker compose logs app | grep "setup code"
```

### 4. Complete the browser setup

Open `http://localhost` or your server's address in a browser, using the configured HTTP port if different from `80`.

The first screen asks for the site region:

| Field | Required | Default value |
| --- | :---: | --- |
| Region | ✅ | Detected from the browser; fallback: `en_GB` |

Choose the region carefully: it determines the profile structure, including clothing sizes, measurements, addresses and phone formats, and cannot be changed after installation.

Continue through the setup wizard:

- Enter the setup code (required; generated by the server).
- Configure the default language, regional format and time zone.
- Review the generated site keys and configure the database.
- Create the administrator account.
- Configure the site and API addresses, and file storage.
- Configure SMTP and send a test email.
- Review reverse proxies, CORS, user paths and access rules.
- Review the configuration and complete the installation.

The bundled database and storage settings are prefilled for a standard Docker deployment. The installer signs you in as the administrator when finished.

For public deployments, configure HTTPS and trusted proxies before inviting users. Keep `.env`, generated keys and backups private.

![screenshot](/assets/screenshot_01.png)

## Architecture

The default Docker Compose deployment consists of four services:

| Service    | Description                                                        |
|------------|--------------------------------------------------------------------|
| `app`      | Nuxt 4 application, including the frontend, API and file delivery. |
| `db`       | PostgreSQL 17 database.                                            |
| `storage`  | Garage 2.6, providing S3-compatible object storage.                |
| `sentinel` | Background health monitoring and administrator alerts.             |

The application is built with Nuxt, Vue, TypeScript, Tailwind CSS and Node.js. External PostgreSQL and S3-compatible storage or local file storage can also be configured.

## Development

**Requirements:** Node.js 22.22.3 or newer and Yarn 4.19.0.

```sh
corepack enable
yarn install --immutable
yarn dev
```

A working database and storage configuration are needed for a fully functional development instance. Alternatively, set `ENVIRONMENT=development` in `.env` and rebuild the Docker Compose stack.

```sh
yarn lint          # Lint and repository checks
yarn typecheck     # TypeScript checks
yarn test:unit     # Unit tests
yarn test:docker   # Integration and smoke tests in a temporary Docker stack
yarn build         # Production build
```

---

Some translations may be missing. Please open issues or a pr for updates.

---

## Documentation

- [Changelog](docs/CHANGELOG.md)
- [Operations](docs/OPERATIONS.md)
- [Localization](docs/LOCALES.md)
- [Brand catalog](docs/BRANDS.md)

## License

Licensed under the [MIT License](LICENSE).

Third-party components and assets are subject to their respective licenses.

See [Third-Party Notices](THIRD_PARTY_NOTICES.md) and the
[LICENSES](LICENSES/) directory for details.
