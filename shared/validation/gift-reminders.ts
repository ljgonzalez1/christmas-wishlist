import { REMINDER_LIMITS, REMINDER_NOTICES } from '../domain/gift-reminders'
import { createDeferredMessage as message } from '../i18n/deferred-messages'
import { z } from './primitives'

const reminderStageSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9_-]{1,24}$/),
  daysBefore: z.number().int().min(0).max(REMINDER_LIMITS.maxDaysBefore),
  minimumOptions: z.number().int().min(1).max(REMINDER_LIMITS.maxMinimumOptions),
  isMinimumShown: z.boolean(),
  notices: z.array(z.enum(REMINDER_NOTICES)).min(1).max(REMINDER_NOTICES.length)
    .refine(notices => new Set(notices).size === notices.length, message('validation.duplicateNotice')),
})

/** Stages with distinct ids and distinct days (two stages on the same day could never both apply). */
export const giftReminderSettingsSchema = z.strictObject({
  enabled: z.boolean(),
  stages: z.array(reminderStageSchema).max(REMINDER_LIMITS.maxStages)
    .refine(stages => new Set(stages.map(stage => stage.id)).size === stages.length, message('validation.duplicateStage'))
    .refine(stages => new Set(stages.map(stage => stage.daysBefore)).size === stages.length, message('validation.duplicateStageDays')),
})

/** A person marks a one-time notice as seen. */
export const reminderSeenSchema = z.strictObject({
  stageId: z.string().regex(/^[a-z0-9_-]{1,24}$/),
  notice: z.enum(['modal_few', 'modal_consequences', 'modal_unreachable']),
})
