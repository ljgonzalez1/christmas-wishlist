import type { ActionResult } from '#shared/contracts/common'
import { z } from 'zod'
import { PROBLEM_FINGERPRINT_PATTERN } from '#shared/domain/problem-kinds'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { dismissSystemAlert } from '#server/modules/system/admin-system-service'

const alertDismissalSchema = z.strictObject({ fingerprint: z.string().regex(PROBLEM_FINGERPRINT_PATTERN) })

/** The admin marks a problem as dealt with (it reopens if it happens again). */
export default defineApiHandler(async (event): Promise<ActionResult> => {
  await requireAdmin(event)
  await dismissSystemAlert((await readValidatedJson(event, alertDismissalSchema)).fingerprint)
  return { message: translateForRequest(event, 'common.doneOk') }
})
