import type { ActionResult } from '#shared/contracts/common'
import type { Gift } from '#shared/contracts/gift'
import type { moneyPledgeSchema } from '#shared/validation/gift'
import type { z } from '#shared/validation/primitives'
import type { ApiClient } from '../api/api-client'

export type MoneyPledgeRequest = z.input<typeof moneyPledgeSchema>

/** The viewer's own part of a money gift: give it, change it or take it back. */
export interface PledgeService {
  savePledge(giftId: string, request: MoneyPledgeRequest): Promise<Gift>
  releasePledge(giftId: string): Promise<ActionResult>
}

function buildPledgePath(giftId: string): string {
  return `/gifts/${encodeURIComponent(giftId)}/pledge`
}

export function createPledgeService(api: ApiClient): PledgeService {
  return {
    savePledge: (giftId, request) => api.put<Gift>(buildPledgePath(giftId), request),
    releasePledge: giftId => api.delete<ActionResult>(buildPledgePath(giftId)),
  }
}
