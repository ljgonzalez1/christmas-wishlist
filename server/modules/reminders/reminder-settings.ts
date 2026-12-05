import { DEFAULT_GIFT_REMINDERS, type GiftReminderSettings } from '#shared/domain/gift-reminders'
import { giftReminderSettingsSchema } from '#shared/validation/gift-reminders'
import { getDatabase } from '#server/core/database/connection'
import { readStoredSettings, saveSetting } from '../settings/settings-repository'

/** The reminder stages (admin only: a stage's minimum may be hidden from members, so they never travel to them). */
const REMINDERS_KEY = 'gift_reminders'

export async function getGiftReminderSettings(): Promise<GiftReminderSettings> {
  const stored = (await readStoredSettings(getDatabase())).get(REMINDERS_KEY)
  const parsed = giftReminderSettingsSchema.safeParse(stored)
  return parsed.success ? parsed.data : DEFAULT_GIFT_REMINDERS
}

export async function saveGiftReminderSettings(settings: GiftReminderSettings): Promise<void> {
  await saveSetting(getDatabase(), REMINDERS_KEY, settings)
}
