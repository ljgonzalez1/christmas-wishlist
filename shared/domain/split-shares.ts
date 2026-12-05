/**
 * Split maths. Percentages are integer basis points (10000 = 100 %) so sums are exact; money is split with the
 * largest-remainder method so the parts always add up to the price, to the last minor unit.
 */
export const FULL_SHARE_BP = 10000

export interface ShareRequest {
  key: string
  basisPoints: number
}

export interface ShareAmount extends ShareRequest {
  amount: number
}

interface ExactShare extends ShareRequest {
  exact: number
  order: number
}

function compareRemainders(left: ExactShare, right: ExactShare): number {
  const remainderDifference = (right.exact - Math.floor(right.exact)) - (left.exact - Math.floor(left.exact))
  return remainderDifference || left.order - right.order
}

/**
 * Splits `price` among the accepted participants; the rest (100 % − Σ) belongs to `reserverKey`.
 * Throws RangeError when the participants exceed 100 %.
 */
export function allocateShares(price: number, participants: ShareRequest[], reserverKey: string): ShareAmount[] {
  const used = participants.reduce((sum, participant) => sum + participant.basisPoints, 0)
  const invalid = participants.some(participant => !Number.isInteger(participant.basisPoints) || participant.basisPoints < 0)
  if (used > FULL_SHARE_BP || invalid) throw new RangeError('shares exceed 100 %')
  const everyone: ShareRequest[] = [{ key: reserverKey, basisPoints: FULL_SHARE_BP - used }, ...participants]
  const exact: ExactShare[] = everyone.map((share, order) => ({ ...share, order, exact: (price * share.basisPoints) / FULL_SHARE_BP }))
  const amounts = exact.map(share => ({ key: share.key, basisPoints: share.basisPoints, amount: Math.floor(share.exact) }))
  let leftover = price - amounts.reduce((sum, share) => sum + share.amount, 0)
  for (const share of [...exact].sort(compareRemainders)) {
    if (leftover <= 0) break
    if (share.basisPoints === 0) continue
    amounts[share.order]!.amount++
    leftover--
  }
  return amounts
}

/** Percentage still free for new participants (basis points). */
export function computeRemainingShare(acceptedBasisPoints: number[]): number {
  return Math.max(0, FULL_SHARE_BP - acceptedBasisPoints.reduce((sum, basisPoints) => sum + basisPoints, 0))
}

/** 3333 → 33.33 (two decimals, no locale). */
export function convertBasisPointsToPercent(basisPoints: number): number {
  return Math.round(basisPoints) / 100
}
