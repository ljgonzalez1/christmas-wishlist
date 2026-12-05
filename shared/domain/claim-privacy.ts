import type { PublicSettings } from '../contracts/settings'

/**
 * What owners may learn about the gifts others committed to give them, and whether members see the gifts someone else
 * already claimed (admin settings; all off by default).
 */
export type ClaimPrivacy = Pick<PublicSettings, 'ownersSeeClaims' | 'ownersSeeGivers' | 'allowGiverReveal' | 'showClaimedSection'>

/** Seeing WHO gives also shows WHICH gifts are claimed. */
export function canOwnersSeeClaims(privacy: ClaimPrivacy): boolean {
  return privacy.ownersSeeClaims || privacy.ownersSeeGivers
}
