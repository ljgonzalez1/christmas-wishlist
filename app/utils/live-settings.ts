import type { PublicSettings } from '#shared/contracts/settings'

/**
 * The public settings an admin may change while people have the site open (an installed app can stay open for
 * days): gift and account fields, what may be changed once saved, quantities, amount limits, connectivity, access rules, notices, push and the
 * system state. Regional settings are left out on
 * purpose: changing them mid-session would reformat every date and amount on screen.
 */
const LIVE_KEYS = [
  'system', 'giftFieldModes', 'giftRequestModes', 'giftEditRules', 'quantityMode', 'amountLimits', 'connectivity', 'accountRequiredFields', 'registrationMode', 'allowRelease', 'announcement', 'maintenance',
  'maintenanceMessage', 'maintenanceUntil', 'maintenanceReason', 'requireEmailCode', 'showClaimedSection', 'ownersSeeClaims', 'ownersSeeGivers', 'allowGiverReveal',
  'eventDate', 'sessionDays', 'push', 'photoMinSide',
] as const satisfies readonly (keyof PublicSettings)[]

export function mergeLiveSettings(current: PublicSettings, latest: PublicSettings): PublicSettings {
  const merged: PublicSettings = { ...current }
  for (const key of LIVE_KEYS) Object.assign(merged, { [key]: latest[key] })
  return merged
}
