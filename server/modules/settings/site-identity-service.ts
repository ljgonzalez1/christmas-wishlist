import type { LocalizedText } from '#shared/i18n/locale-codes'
import { siteIdentitySchema } from '#shared/validation/admin-site'
import { getDatabase, type QueryRunner } from '#server/core/database/connection'
import { readSetting, saveSetting } from './settings-repository'

/** Name, description and search-engine choices of the site (editable by the admin; kept in memory). */
export interface SiteIdentitySettings {
  name: LocalizedText
  description: LocalizedText
  /** Search engines may index the public pages */
  indexable: boolean
  /** Known crawlers and AI bots get a 403 (robots.txt says so too) */
  blockBots: boolean
  /** 16.11.1: AI crawlers may read the public pages too (only with indexable; robots.txt, ai.txt, llms.txt) */
  allowAi: boolean
}

export const DEFAULT_SITE_IDENTITY: SiteIdentitySettings = {
  name: { es: 'Lista Navideña', en: 'Christmas List' },
  description: { es: 'La lista de deseos navideña privada del grupo.', en: 'The group\'s private Christmas wish list.' },
  indexable: false,
  blockBots: true,
  allowAi: false,
}

const SITE_IDENTITY_KEY = 'site_identity'
let snapshot: SiteIdentitySettings = DEFAULT_SITE_IDENTITY

export function getSiteIdentity(): SiteIdentitySettings {
  return snapshot
}

export async function loadSiteIdentity(runner: QueryRunner = getDatabase()): Promise<SiteIdentitySettings> {
  const parsed = siteIdentitySchema.safeParse(await readSetting(runner, SITE_IDENTITY_KEY))
  snapshot = parsed.success ? parsed.data : DEFAULT_SITE_IDENTITY
  return snapshot
}

export async function saveSiteIdentity(runner: QueryRunner, identity: SiteIdentitySettings): Promise<void> {
  await saveSetting(runner, SITE_IDENTITY_KEY, identity)
  snapshot = identity
}
