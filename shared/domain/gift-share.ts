import type { Gift } from '../contracts/gift'

/**
 * The viewer's part of a gift they reserved, share (exact split by percentage) or pledged to (money on its own; 16.14.0:
 * the money of a pack is reserved with the pack, for an amount, like a gift card).
 */
export function computeOwnShare(gift: Gift): number {
  if (gift.money && gift.group?.kind !== 'set') return gift.money.myPledge?.amount ?? 0
  const reservation = gift.reservation
  if (!reservation) return 0
  if (reservation.reservedByMe) return reservation.reserverAmount
  return reservation.participants.find(participant => participant.isMe && participant.status === 'accepted')?.amount ?? 0
}
