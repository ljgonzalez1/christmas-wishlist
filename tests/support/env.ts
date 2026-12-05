import { readFileSync } from 'node:fs'

/** Reads .env (no dependencies) to get test credentials. */
export function loadDotEnv(path = '.env'): Record<string, string> {
  const out: Record<string, string> = {}
  try {
    for (const line of readFileSync(path, 'utf8').split('\n')) {
      const match = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim())
      if (match) out[match[1]!] = match[2]!
    }
  }
  catch { /* no .env */ }
  return out
}

const env = { ...loadDotEnv(), ...process.env } as Record<string, string>

export const BASE_URL = env.TEST_BASE_URL ?? 'http://127.0.0.1'
export const DATABASE_URL = env.TEST_DATABASE_URL ?? `postgres://${env.POSTGRES_USER ?? 'lista'}:${env.POSTGRES_PASSWORD}@127.0.0.1:55432/${env.POSTGRES_DB ?? 'lista'}`
/** The administrator the test setup creates (the first-run setup is done by tests/support/global-setup.ts) */
export const ADMIN = { username: env.TEST_ADMIN_USERNAME ?? 'santa', password: env.TEST_ADMIN_PASSWORD ?? 'integration-admin-password' }
/** Printed in the app's log on the first start and kept in the keys volume (SETUP_CODE) */
export const SETUP_CODE = env.TEST_SETUP_CODE ?? ''
