import { setupCodeSchema } from '#shared/validation/infrastructure'
import { UnauthorizedError } from '#server/core/errors/app-errors'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { assertSetupPending, isSetupCodeCorrect } from '#server/modules/setup/setup-guard'

/** Checks the setup code typed on the first screen (10 wrong tries per 10 minutes). */
export default defineApiHandler(async (event): Promise<{ isCorrect: true }> => {
  assertSetupPending()
  await enforceRateLimit(event, { name: 'setup-code', limit: 10, windowMs: 10 * 60_000 })
  const { code } = await readValidatedJson(event, setupCodeSchema)
  if (!isSetupCodeCorrect(code)) throw new UnauthorizedError('errors.setupCode')
  return { isCorrect: true }
})
