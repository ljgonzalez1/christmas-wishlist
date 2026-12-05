import { alertOnFailure } from '#server/core/logging/failure-notes'
import { createHash, randomBytes } from 'node:crypto'
import type { KeyRotated, PanelKeyEntry, RotatableKey } from '#shared/contracts/infrastructure'
import { isRotatableKey } from '#shared/contracts/infrastructure'
import { findKey, isKeyFromEnvironment, readKey, writeKey } from '#server/core/config/keys-store'
import { getDatabase } from '#server/core/database/connection'
import { ConflictError } from '#server/core/errors/app-errors'
import { revokeEverySession } from '../auth/session-repository'
import { getMailSettings, saveMailSettings } from '../mail/mail-settings-service'

/**
 * The site's own keys after the setup. JWT_SECRET can be replaced (every session and e-mailed link ends);
 * SETTINGS_KEY can be replaced (the stored mail secrets are opened with the old key and sealed again with the new one);
 * PASSWORD_PEPPER cannot (every password would stop working). Keys set in .env only change in .env.
 */
const PANEL_KEYS = ['JWT_SECRET', 'PASSWORD_PEPPER', 'SETTINGS_KEY'] as const
const RANDOM_KEY_BYTES = 32

function computeFingerprint(value: string | null): string {
  return value ? createHash('sha256').update(value).digest('hex').slice(0, 12) : ''
}

export function listPanelKeys(): PanelKeyEntry[] {
  return PANEL_KEYS.map(name => ({
    name,
    fingerprint: computeFingerprint(findKey(name)),
    isFromEnvironment: isKeyFromEnvironment(name),
    canRotate: isRotatableKey(name) && !isKeyFromEnvironment(name),
  }))
}

async function replaceSigningKey(value: string): Promise<void> {
  await writeKey('JWT_SECRET', value)
  await revokeEverySession(getDatabase())
}

/** The mail secrets are read with the old key first; if sealing them again fails, the old key comes back. */
async function replaceSettingsKey(value: string): Promise<void> {
  const previousKey = readKey('SETTINGS_KEY')
  const mail = await getMailSettings()
  await writeKey('SETTINGS_KEY', value)
  try {
    await saveMailSettings({
      transport: mail.transport, host: mail.host, port: mail.port, security: mail.security, user: mail.user ?? undefined,
      password: mail.password ?? undefined, apiKey: mail.apiKey ?? undefined, fromName: mail.fromName, fromAddress: mail.fromAddress ?? '',
      webViewBaseUrl: mail.webViewBaseUrl,
    })
  }
  catch (error) {
    // 16.13.1: if even the old key cannot come back, that is logged as an error; the original failure is still the answer
    await writeKey('SETTINGS_KEY', previousKey).catch(alertOnFailure('key rotation: the previous settings key could not be restored'))
    throw error
  }
}

/** An empty value means a new random one. */
export async function rotateKey(name: RotatableKey, typedValue: string): Promise<KeyRotated> {
  if (isKeyFromEnvironment(name)) throw new ConflictError('errors.keyFromEnvironment')
  const value = typedValue || randomBytes(RANDOM_KEY_BYTES).toString('hex')
  if (name === 'JWT_SECRET') await replaceSigningKey(value)
  else await replaceSettingsKey(value)
  return { name, isSignedOut: name === 'JWT_SECRET' }
}
