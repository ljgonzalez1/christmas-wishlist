import { TUNING } from '#shared/config/tuning'
import { CLIENT_INSTANCE_PATTERN } from '#shared/text/identifiers'
import { readStoredValue, writeStoredValue } from './site-storage'

const STORAGE_KEY = 'ln-instance'
const SERVER_PLACEHOLDER = 'server-render-instance'
const RANDOM_BYTES = TUNING.appUtilsClientInstance.RANDOM_BYTES

const BASE64URL_REPLACEMENTS: Record<string, string> = { '+': '-', '/': '_', '=': '' }

function createInstanceId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(RANDOM_BYTES))
  const base64 = btoa(String.fromCharCode(...bytes))
  return base64.replace(/[+/=]/g, character => BASE64URL_REPLACEMENTS[character] ?? '')
}

/** Random id of this tab: the server uses it to rate-limit e-mails per open page. */
export function getClientInstanceId(): string {
  if (import.meta.server) return SERVER_PLACEHOLDER
  const stored = readStoredValue('session', STORAGE_KEY)
  if (stored && CLIENT_INSTANCE_PATTERN.test(stored)) return stored
  const created = createInstanceId()
  writeStoredValue('session', STORAGE_KEY, created)
  return created
}
