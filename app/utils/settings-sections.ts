import type { LottieIconName } from '#shared/constants/lottie-icons'

/**
 * The admin's settings in small groups (16.10.1; 16.10.2 adds Photos) instead of one long page: each group is one card, chosen from a row
 * of tabs (remembered in the address as ?section=…). The site settings of every group are still saved together; the
 * reminders keep their own form.
 */
export const SETTINGS_SECTIONS = [
  'general', 'accounts', 'privacy', 'giftFields', 'photos', 'giftEditing', 'amounts', 'notices', 'reminders', 'maintenance', 'connectivity',
] as const
export type SettingsSection = typeof SETTINGS_SECTIONS[number]

export const DEFAULT_SETTINGS_SECTION: SettingsSection = 'general'

export const SETTINGS_SECTION_ICONS: Record<SettingsSection, LottieIconName> = {
  general: 'globe', accounts: 'users', privacy: 'lock', giftFields: 'gift', photos: 'camera', giftEditing: 'pencil', amounts: 'coin',
  notices: 'bell', reminders: 'note', maintenance: 'gear', connectivity: 'pulse',
}

/** The reminders are saved on their own: the general save bar steps aside there. */
export function hasOwnSaving(section: SettingsSection): boolean {
  return section === 'reminders'
}

/** A section named in the address, or the first one. */
export function readSettingsSection(value: unknown): SettingsSection {
  return SETTINGS_SECTIONS.find(section => section === value) ?? DEFAULT_SETTINGS_SECTION
}

/** Where a field's message is shown, by its first key ("connectivity.slowMs" → connectivity). */
export const SETTING_FIELD_SECTIONS: Readonly<Record<string, SettingsSection>> = {
  eventDate: 'general', announcement: 'general', defaultLocale: 'general', defaultLanguage: 'general', timeZone: 'general',
  registrationMode: 'accounts', requireEmailCode: 'accounts', sessionDays: 'accounts', accountRequiredFields: 'accounts',
  ownersSeeClaims: 'privacy', ownersSeeGivers: 'privacy', allowGiverReveal: 'privacy', showClaimedSection: 'privacy', allowRelease: 'privacy',
  giftFieldModes: 'giftFields', giftRequestModes: 'giftFields', photoMinSide: 'photos', giftEditRules: 'giftEditing',
  quantityMode: 'amounts', amountLimits: 'amounts', cardBranding: 'amounts', cardCatalog: 'amounts',
  pushEnabled: 'notices', installButton: 'notices', installNotice: 'notices',
  maintenance: 'maintenance', maintenanceMessage: 'maintenance', maintenanceUntil: 'maintenance',
  connectivity: 'connectivity',
}

export function findFieldSection(field: string): SettingsSection {
  return SETTING_FIELD_SECTIONS[field.split('.')[0] ?? ''] ?? DEFAULT_SETTINGS_SECTION
}

/** How many messages each section has (for the dot on its tab). */
export function countSectionErrors(fieldErrors: Record<string, string>): Partial<Record<SettingsSection, number>> {
  const counts: Partial<Record<SettingsSection, number>> = {}
  for (const field of Object.keys(fieldErrors)) {
    const section = findFieldSection(field)
    counts[section] = (counts[section] ?? 0) + 1
  }
  return counts
}
