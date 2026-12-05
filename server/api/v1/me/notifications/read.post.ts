import type { ActionResult } from '#shared/contracts/common'
import { notificationReadSchema } from '#shared/validation/notification'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { translateForRequest } from '#server/core/i18n/request-translation'
import { requireMember } from '#server/modules/auth/access-guards'
import { markRead } from '#server/modules/notifications/notification-service'

/** Marks notifications as read (all of them when no ids are given). */
export default defineApiHandler(async (event): Promise<ActionResult> => {
  const auth = await requireMember(event)
  const body = await readValidatedJson(event, notificationReadSchema)
  await markRead(auth.account.id, body.ids ?? null)
  return { message: translateForRequest(event, 'common.doneOk') }
})
