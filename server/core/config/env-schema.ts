import { PASSWORDS } from '#shared/config/passwords'
import { z } from 'zod'
import { STRENGTH_CATEGORIES } from '#shared/password/categories'

/**
 * Environment variables (.env), validated on start-up: how the process runs, the file storage and the addresses
 * the setup offers. Mail, database, the administrator and every site option come from the first-run setup.
 * Each variable is documented in .env.example.
 */
const buildBooleanFlag = (fallback: boolean) => z.union([z.string(), z.boolean(), z.undefined()]).optional()
  .transform(value => (value === undefined || value === '' ? fallback : value === true || value === 'true' || value === '1' || value === 'yes'))

const pathList = z.union([z.string(), z.undefined()]).optional()
  .transform(value => (value ?? '').split(',').map(entry => entry.trim()).filter(Boolean))

/** Empty or at least 32 characters (empty = use the generated key). */
const optionalSecret = z.string().optional().transform(value => value?.trim() || undefined)
  .refine(value => value === undefined || value.length >= 32, 'keys set in .env need at least 32 characters (or leave them empty)')
const port = z.coerce.number().int().min(1).max(65535)
const bucketName = z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/, 'a bucket name: 3–63 of a-z, 0-9 and "-"')

export const envSchema = z.object({
  NODE_ENV: z.string().default('production'),
  // Set by docker-compose.yml, not by .env: "app" serves the site, "sentinel" only watches it
  ROLE: z.string().default('app').transform(value => (value.trim().toLowerCase() === 'sentinel' ? 'sentinel' as const : 'app' as const)),
  // Where the sentinel reaches the app inside Docker (its other routes come from the frontend and API addresses)
  SENTINEL_TARGET_URL: z.string().url().default('http://app:3000'),
  // 16.12.0, set by the app container itself (docker/app/front-proxy.sh), never by .env: "nginx" when its front
  // proxy answers port 3000 and the app listens on 127.0.0.1 behind it; and where that proxy reaches the bundled
  // storage's S3 API ("storage:3900"; empty when the storage is another one)
  LISTA_FRONT_PROXY: z.enum(['none', 'nginx']).default('none'),
  LISTA_FRONT_PROXY_STORAGE: z.string().trim().max(255).default(''),

  // Keys and the bootstrap file (database and storage connections written by the setup). A Docker volume by default
  KEYS_DIR: z.string().default('/var/lib/lista-keys'),
  // Optional overrides of the generated keys (empty = the value kept in KEYS_DIR, generated once)
  JWT_SECRET: optionalSecret,
  PASSWORD_PEPPER: optionalSecret,
  SETTINGS_KEY: optionalSecret,
  // One-shot recovery: when set, the administrator's password becomes this value on start-up (remove it afterwards)
  ADMIN_RESET_PASSWORD: z.string().optional(),

  // What the setup offers by default: the services of docker-compose.yml (change them in the setup, not here)
  BUNDLED_DB_HOST: z.string().default('db'),
  BUNDLED_DB_PORT: port.default(5432),
  BUNDLED_DB_NAME: z.string().default('lista'),
  BUNDLED_DB_USER: z.string().default('lista'),

  // File storage: needed before the setup (the system's assets live there). S3 (the bundled Garage by default; its
  // keys come from KEYS_DIR when empty) or a local folder. The setup may point it elsewhere; the buckets it creates
  // are kept as they are
  STORAGE_DRIVER: z.enum(['s3', 'local']).default('s3'),
  STORAGE_ENDPOINT: z.union([z.literal(''), z.string().url()]).default('http://storage:3900'),
  STORAGE_REGION: z.string().default('garage'),
  STORAGE_ACCESS_KEY: z.string().optional().transform(value => value?.trim() || undefined),
  STORAGE_SECRET_KEY: z.string().optional().transform(value => value?.trim() || undefined),
  STORAGE_FORCE_PATH_STYLE: buildBooleanFlag(true),
  STORAGE_DIRECTORY: z.string().default('/data/files'),
  // The four buckets, also their path on the file addresses. assets is fixed here (it is filled before the setup);
  // the setup may rename the other three, then they never change. All different, none "/"
  STORAGE_BUCKET_ASSETS: bucketName.default('assets'),
  STORAGE_BUCKET_PROFILES: bucketName.default('profiles'),
  STORAGE_BUCKET_GIFTS: bucketName.default('gifts'),
  STORAGE_BUCKET_APP: bucketName.default('app'),
  // 16.7.0 backups: their own bucket (never copied into a backup), created when the first backup is saved
  STORAGE_BUCKET_BACKUPS: bucketName.default('bak'),
  // Where a backup or a restore is put together (empty = <FILES_DIR>/backup-work); emptied at every start
  BACKUP_WORK_DIR: z.string().optional().transform(value => value?.trim() || undefined),
  // How long a backup may keep the site closed while it copies the database and the files (5 minutes by default):
  // past it the backup is abandoned and the site opens again
  BACKUP_FREEZE_MAX_SECONDS: z.coerce.number().int().min(60).max(3_600).default(300),
  // The same limit for a restore (it also loads the database and writes the files back)
  BACKUP_RESTORE_MAX_SECONDS: z.coerce.number().int().min(300).max(7_200).default(1_800),
  // Largest backup accepted from the admin's computer
  BACKUP_UPLOAD_MAX_MB: z.coerce.number().int().min(16).max(65_536).default(4_096),
  // Folder of pg_dump and psql (empty = the image's, PostgreSQL 17)
  BACKUP_PG_BIN_DIR: z.string().optional().transform(value => value?.trim() || undefined),

  // Addresses offered by the setup (comma-separated; editable there and later in the panel, never their paths for
  // the pages, which always live at "/"). The pages' hosts; empty = the address the setup is opened at, plus "*"
  SITE_HOSTS: pathList,
  // The API in priority order: host + path ("https://api.example.com/v17") or a path alone ("/api": on every page host)
  API_ENTRIES: pathList.transform(entries => (entries.length ? entries : ['/api'])),
  // Where the buckets are served: host + prepath ("https://cdn.example.com", "https://x/cdn") or a prepath alone.
  // Before the setup the buckets answer at the root of the page host (/<bucket>/…)
  CDN_ENTRIES: pathList.transform(entries => (entries.length ? entries : ['/cdn'])),

  EXCHANGE_API_URLS: z.string().default('https://open.er-api.com/v6/latest/{from},https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/{from_lower}.json'),
  MAIL_WEBVIEW_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  // Problems the app cannot solve are e-mailed to the admin as a digest: at most one e-mail per interval and a few a
  // day, and only once the process has been up for the grace period (start-up noise is not mailed)
  ALERT_EMAIL_MIN_INTERVAL_MINUTES: z.coerce.number().int().min(5).max(1_440).default(60),
  ALERT_EMAILS_PER_DAY: z.coerce.number().int().min(1).max(288).default(24),
  ALERT_GRACE_MINUTES: z.coerce.number().int().min(0).max(1_440).default(60),

  BCRYPT_COST: z.coerce.number().int().min(8).max(15).default(10),
  PASSWORD_SOFTMIN_LAMBDA: z.coerce.number().min(PASSWORDS.lambda.min).max(PASSWORDS.lambda.max).default(PASSWORDS.lambda.default),
  PASSWORD_MIN_CATEGORY: z.enum(STRENGTH_CATEGORIES).default('medium'),
  PASSWORD_DICTIONARIES: buildBooleanFlag(true),
  PASSWORD_DICTIONARY_PATH: z.string().default('/app/data/common-passwords-1m.txt'),

  DB_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),

  // Local state (watch files)
  FILES_DIR: z.string().default('/data/files'),
  // Extra paths whose disk usage is watched (≥ 90 % → the admin is told), e.g. the database volume mounted read-only
  STORAGE_WATCH_PATHS: pathList,

  // Logs (one rolling file; the admin opens it from Administration → System, as a copy at a random uuid)
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  LOG_DIR: z.string().default('/logs'),
  LOG_FILE_MAX_MB: z.coerce.number().int().min(1).max(1024).default(16),
  LOG_CHUNK_MB: z.coerce.number().int().min(1).max(1024).default(8),
  LOG_ARCHIVES: z.coerce.number().int().min(1).max(1000).default(32),

  RATE_LIMIT_FACTOR: z.coerce.number().int().min(1).max(1000).default(1),
  COOKIE_SECURE: z.enum(['auto', 'true', 'false']).default('auto'),
  /** Gift photos stored stretched up to 4096 px (16.3 default; false keeps the uploaded size, the copies still stretch) */
  IMAGE_UPSCALE: buildBooleanFlag(true),
  IMAGE_CONCURRENCY: z.coerce.number().int().min(0).max(64).default(0),
  /** No longer used (16.12.0: a photo's address is public, without token); still accepted so every .env keeps working */
  IMAGE_URL_SIGNING: buildBooleanFlag(true),
})

export type EnvironmentVariables = z.infer<typeof envSchema>
