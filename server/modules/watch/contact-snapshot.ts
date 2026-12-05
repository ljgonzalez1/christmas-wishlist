import { isLocaleCode, type LocaleCode } from '#shared/i18n/locale-codes'
import { getDatabase } from '#server/core/database/connection'
import { findAdminRecipient } from '../mail/mail-recipients'
import { MAIL_SETTINGS_KEY } from '../mail/mail-settings'
import { readStoredSettings } from '../settings/settings-repository'
import { getSiteSettings } from '../settings/site-settings-service'
import { readWatchState, writeWatchState } from './watch-state-file'

/**
 * What an outage e-mail needs when the database may be gone: the mail settings exactly as stored (secrets stay
 * sealed with SETTINGS_KEY), the admin's address and the site's time zone. Copied from the database while it answers.
 */
export interface AdminContact {
  email: string
  name: string | null
  locale: LocaleCode
}

export interface ContactSnapshot {
  storedMailSettings: unknown
  admin: AdminContact | null
  timeZone: string
}

const SNAPSHOT_FILE = 'contact'

let currentSnapshot: ContactSnapshot | null = null

function readAdminContact(value: unknown): AdminContact | null {
  const candidate = value as Partial<AdminContact> | null
  if (!candidate || typeof candidate.email !== 'string' || !candidate.email || !isLocaleCode(candidate.locale)) return null
  return { email: candidate.email, name: typeof candidate.name === 'string' ? candidate.name : null, locale: candidate.locale }
}

function parseSnapshot(value: unknown): ContactSnapshot | null {
  const candidate = value as Partial<ContactSnapshot> | null
  if (!candidate || typeof candidate.timeZone !== 'string') return null
  return { storedMailSettings: candidate.storedMailSettings ?? null, admin: readAdminContact(candidate.admin), timeZone: candidate.timeZone }
}

async function readSnapshotFromDatabase(): Promise<ContactSnapshot> {
  const [stored, recipient, settings] = await Promise.all([readStoredSettings(getDatabase()), findAdminRecipient(), getSiteSettings()])
  const admin = recipient?.email ? { email: recipient.email, name: recipient.name, locale: recipient.locale } : null
  return { storedMailSettings: stored.get(MAIL_SETTINGS_KEY) ?? null, admin, timeZone: settings.timeZone }
}

/** Copies the current values from the database (only rewrites the file when something changed). */
export async function refreshContactSnapshot(): Promise<void> {
  const fresh = await readSnapshotFromDatabase()
  if (JSON.stringify(fresh) === JSON.stringify(currentSnapshot)) return
  currentSnapshot = fresh
  await writeWatchState(SNAPSHOT_FILE, fresh)
}

/** The last copy (memory first, then the file left by an earlier run), or null if the database never answered. */
export async function readContactSnapshot(): Promise<ContactSnapshot | null> {
  currentSnapshot ??= parseSnapshot(await readWatchState(SNAPSHOT_FILE))
  return currentSnapshot
}
