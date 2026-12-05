import { TUNING } from '#shared/config/tuning'
import type { MailSettingsView } from '#shared/contracts/admin'
import { MANDATORY_MAIL_TEMPLATES, MAIL_TEMPLATES, type MailTemplate } from '#shared/constants/mail'
import type { MailSettingsUpdate } from '#shared/validation/admin-site'
import { isPublicOrigin } from '#shared/network/origins'
import { buildDefaultSenderAddress, findCanonicalOrigin } from '#server/core/config/site-links'
import { getDatabase } from '#server/core/database/connection'
import { decryptSecret, encryptSecret } from '#server/core/security/secret-box'
import { readStoredSettings, saveSetting } from '../settings/settings-repository'
import {
  buildEnabledTemplates, buildMailSettings, ENABLED_TEMPLATES_KEY, isTemplateMandatory, MAIL_SETTINGS_KEY,
  type EnabledTemplates, type MailSettings, type StoredMailSettings,
} from './mail-settings'
import { closeMailTransport } from './mail-transport'

const CACHE_LIFETIME_MS = TUNING.serverModulesMailMailSettingsService.CACHE_LIFETIME_MS

interface MailState {
  readAt: number
  settings: MailSettings
  enabled: EnabledTemplates
  storedValue: unknown
}

let cachedState: MailState | null = null

async function readMailState(): Promise<MailState> {
  if (cachedState && Date.now() - cachedState.readAt < CACHE_LIFETIME_MS) return cachedState
  const stored = await readStoredSettings(getDatabase())
  const storedValue = stored.get(MAIL_SETTINGS_KEY)
  cachedState = {
    readAt: Date.now(),
    settings: buildMailSettings(storedValue),
    enabled: buildEnabledTemplates(stored.get(ENABLED_TEMPLATES_KEY)),
    storedValue,
  }
  return cachedState
}

export async function getMailSettings(): Promise<MailSettings> {
  return (await readMailState()).settings
}

export async function isTemplateEnabled(template: MailTemplate): Promise<boolean> {
  return (await readMailState()).enabled[template]
}

/**
 * Where the "open in the browser" link points ('' = no link): the address chosen for it when it is public (or
 * when the site has no public address either), otherwise the site's own address. A local address saved by an
 * earlier setup (http://localhost…) never ends up in e-mails while the site has a public one.
 */
export function resolveWebViewBase(settings: MailSettings): string {
  if (!settings.webViewEnabled) return ''
  const chosen = settings.webViewBaseUrl.replace(/\/+$/, '')
  const site = findCanonicalOrigin()
  if (chosen && (isPublicOrigin(new URL(chosen).origin) || !isPublicOrigin(site))) return chosen
  return site
}

/** The configuration for the panel: secrets are never returned, only whether they exist. */
export async function getMailSettingsView(): Promise<MailSettingsView> {
  const { settings, enabled } = await readMailState()
  return {
    transport: settings.transport,
    host: settings.host,
    port: settings.port,
    security: settings.security,
    user: settings.user,
    hasPassword: Boolean(settings.password),
    hasApiKey: Boolean(settings.apiKey),
    fromName: settings.fromName,
    fromAddress: settings.fromAddress ?? '',
    defaultFromAddress: buildDefaultSenderAddress(),
    webViewEnabled: settings.webViewEnabled,
    webViewBaseUrl: settings.webViewBaseUrl,
    linkOrigin: findCanonicalOrigin(),
    isLinkOriginPublic: isPublicOrigin(findCanonicalOrigin()),
    enabled,
    mandatory: [...MANDATORY_MAIL_TEMPLATES],
  }
}

/** An empty secret in the form keeps the previous one. */
function sealSecret(newSecret: string | undefined, currentSecret: string | null): string | null {
  const secret = newSecret || currentSecret
  return secret ? encryptSecret(secret) : null
}

export async function saveMailSettings(update: MailSettingsUpdate): Promise<void> {
  const current = await getMailSettings()
  const stored: StoredMailSettings = {
    transport: update.transport,
    host: update.host,
    port: update.port,
    security: update.security,
    user: update.user ?? null,
    sealedPassword: sealSecret(update.password, current.password),
    sealedApiKey: sealSecret(update.apiKey, current.apiKey),
    fromName: update.fromName,
    fromAddress: update.fromAddress || null,
    webViewEnabled: update.webViewEnabled ?? current.webViewEnabled,
    webViewBaseUrl: update.webViewBaseUrl ?? current.webViewBaseUrl,
  }
  await saveSetting(getDatabase(), MAIL_SETTINGS_KEY, stored)
  cachedState = null
  closeMailTransport()
}

export async function saveEnabledTemplates(choices: Partial<Record<MailTemplate, boolean>>): Promise<void> {
  const enabled = Object.fromEntries(MAIL_TEMPLATES.map(template => [template, isTemplateMandatory(template) || choices[template] !== false]))
  await saveSetting(getDatabase(), ENABLED_TEMPLATES_KEY, enabled)
  cachedState = null
}

/**
 * 16.9.0: after restoring another installation's backup while .env fixes a different SETTINGS_KEY: the stored mail
 * secrets are opened with that installation's key and sealed again with this one (any that do not open stay as they
 * are). How many were sealed again.
 */
export async function resealMailSecrets(previousSettingsKey: string): Promise<number> {
  const stored = (await readStoredSettings(getDatabase())).get(MAIL_SETTINGS_KEY)
  if (!stored || typeof stored !== 'object') return 0
  const record = { ...(stored as Record<string, unknown>) }
  let resealed = 0
  for (const field of ['sealedPassword', 'sealedApiKey']) {
    const sealed = record[field]
    const opened = typeof sealed === 'string' ? decryptSecret(sealed, previousSettingsKey) : null
    if (opened === null) continue
    record[field] = encryptSecret(opened)
    resealed++
  }
  if (resealed) {
    await saveSetting(getDatabase(), MAIL_SETTINGS_KEY, record)
    cachedState = null
    closeMailTransport()
  }
  return resealed
}
