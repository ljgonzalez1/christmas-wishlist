import type { Gift } from '#shared/contracts/gift'

/**
 * Still open for giving: items with units nobody took (or, on one's own list, not known to be claimed), gift cards
 * nobody claimed, and money the viewer has not pledged yet (each person gives "their own copy" once; it stays open
 * for everybody else).
 */
export function isGiftOpen(gift: Gift): boolean {
  // 16.14.0: a pack's money is taken with the pack (like any of its elements)
  if (gift.kind === 'money' && gift.group?.kind !== 'set') return !gift.money?.myPledge
  return gift.isClaimed !== true
}

/**
 * Someone committed to it: everything taken, the viewer's own units or share, and for money the viewer's own pledge
 * or other people's pledges when the admin shows them. An item with free units the viewer partly holds, or money
 * others pledged, can therefore be in both groups.
 */
export function isGiftCommitted(gift: Gift): boolean {
  return gift.isClaimed === true || gift.reservation !== null || !!gift.money?.myPledge || !!gift.money?.otherPledges
}

/** The viewer's own commitments first (their reservations, shares and pledges). */
export function compareByOwnCommitment(first: Gift, second: Gift): number {
  const isMine = (gift: Gift): number => Number(gift.reservation !== null || !!gift.money?.myPledge)
  return isMine(second) - isMine(first)
}
