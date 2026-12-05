import type { ReservationsPage } from '#shared/contracts/gift'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { buildViewer } from '#server/modules/auth/auth-context'
import { requireMember } from '#server/modules/auth/access-guards'
import { computeBudgetSummary } from '#server/modules/finance/budget-service'
import { listGiftsForViewer } from '#server/modules/gifts/gift-queries'
import { DEFAULT_GIFT_FILTER } from '#server/modules/gifts/gift-types'

/** Gifts I reserved or share, with my spending summary. */
export default defineApiHandler(async (event): Promise<ReservationsPage> => {
  const auth = await requireMember(event)
  preventCaching(event)
  const viewer = buildViewer(auth)
  const [items, budget] = await Promise.all([
    listGiftsForViewer(viewer, { ...DEFAULT_GIFT_FILTER, reservedByViewer: true, sort: 'recent' }),
    computeBudgetSummary(viewer, auth.account.initialBudget),
  ])
  return { items, budget }
})
