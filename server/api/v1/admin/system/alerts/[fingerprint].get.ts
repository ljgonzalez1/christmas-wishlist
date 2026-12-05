import type { SystemAlertDetail } from '#shared/contracts/admin'
import { PROBLEM_FINGERPRINT_PATTERN } from '#shared/domain/problem-kinds'
import { NotFoundError } from '#server/core/errors/app-errors'
import { defineApiHandler } from '#server/core/http/api-handler'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { getSystemAlertDetail } from '#server/modules/system/admin-system-service'

/** One problem of the admin's log, with its lines in the log file (its window in Administration → System). */
export default defineApiHandler(async (event): Promise<SystemAlertDetail> => {
  await requireAdmin(event)
  const fingerprint = getRouterParam(event, 'fingerprint') ?? ''
  if (!PROBLEM_FINGERPRINT_PATTERN.test(fingerprint)) throw new NotFoundError()
  setResponseHeader(event, 'cache-control', 'no-store')
  return await getSystemAlertDetail(fingerprint)
})
