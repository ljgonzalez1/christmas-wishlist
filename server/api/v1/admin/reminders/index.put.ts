import type { GiftReminderSettings } from '#shared/domain/gift-reminders'
import { giftReminderSettingsSchema } from '#shared/validation/gift-reminders'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { recordAudit } from '#server/modules/audit/audit-service'
import { getGiftReminderSettings, saveGiftReminderSettings } from '#server/modules/reminders/reminder-settings'

/** Replaces the whole list of stages (it is edited as one table). */
export default defineApiHandler(async (event): Promise<GiftReminderSettings> => {
  const auth = await requireAdmin(event)
  const body = await readValidatedJson(event, giftReminderSettingsSchema)
  await saveGiftReminderSettings(body)
  await recordAudit(buildRequestActor(event, auth), 'settings_updated', { type: 'settings', id: 'gift_reminders' }, { enabled: body.enabled, stages: body.stages.length })
  return await getGiftReminderSettings()
})
