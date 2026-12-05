import type { ActionResult } from '#shared/contracts/common'
import { currencyChangeSchema } from '#shared/validation/admin-site'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { applyCurrencyChange, getCurrencyOverview } from '#server/modules/currency/currency-service'

/** Converts every amount with the rate and changes the site's currency (atomic). */
export default defineApiHandler(async (event): Promise<ActionResult> => {
  await enforceRateLimit(event, { name: 'currency-apply', limit: 5, windowMs: 10 * 60_000 })
  const auth = await requireAdmin(event)
  const body = await readValidatedJson(event, currencyChangeSchema)
  await applyCurrencyChange(body.currency, body.rate, body.source ?? 'manual', buildRequestActor(event, auth))
  const [latest] = (await getCurrencyOverview()).history
  return { message: translateForRequest(event, 'api.currencyChanged', { to: body.currency, count: latest?.converted ?? 0 }) }
})
