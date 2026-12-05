import type { KeyEntry } from '#shared/contracts/infrastructure'
import type { SETUP_EDITABLE_KEYS } from '#shared/validation/infrastructure'
import { listKeys, writeKey } from '#server/core/config/keys-store'
import { getDatabase, hasDatabase } from '#server/core/database/connection'
import { ConflictError } from '#server/core/errors/app-errors'
import { readSetting } from '../settings/settings-repository'
import { MAIL_SETTINGS_KEY } from '../mail/mail-settings'

/**
 * The setup's keys step: the generated values are shown so they can be copied; each may be replaced (by a value
 * typed or generated in the browser) while the setup is pending. The settings key cannot change once it encrypts
 * the saved mail configuration; keys set in .env are changed there.
 */
type EditableKey = typeof SETUP_EDITABLE_KEYS[number]

async function isSettingsKeyInUse(): Promise<boolean> {
  return hasDatabase() && (await readSetting(getDatabase(), MAIL_SETTINGS_KEY)) !== undefined
}

export function listSetupKeys(): KeyEntry[] {
  return listKeys()
}

export async function replaceSetupKeys(values: Partial<Record<EditableKey, string>>): Promise<void> {
  const current = new Map(listKeys().map(entry => [entry.name, entry]))
  const changes = (Object.entries(values) as [EditableKey, string][]).filter(([name, value]) => current.get(name)?.value !== value)
  if (changes.some(([name]) => current.get(name)?.isFromEnvironment)) throw new ConflictError('errors.keyFromEnvironment')
  if (changes.some(([name]) => name === 'SETTINGS_KEY') && await isSettingsKeyInUse()) throw new ConflictError('errors.settingsKeyInUse')
  for (const [name, value] of changes) await writeKey(name, value)
}
