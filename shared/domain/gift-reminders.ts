/**
 * Reminders to add gift options as the event approaches (admin-configurable stages). A stage applies from its
 * `daysBefore` until the next stage starts. The count is the person's own wishes (not received): it never reveals
 * whether something is claimed. A person's "max gift options" setting cancels every stage asking for that many or more.
 */
/** 16.9.0: "email" sends the reminder by e-mail too, at most once a day per person while the stage applies */
export const REMINDER_NOTICES = ['notification', 'warning', 'modal_few', 'modal_consequences', 'modal_unreachable', 'email'] as const
export type ReminderNotice = typeof REMINDER_NOTICES[number]

export interface ReminderStage {
  /** Stable key (seen notices are remembered by it) */
  id: string
  daysBefore: number
  minimumOptions: number
  /** Whether the person is told the number (the admin always sees it) */
  isMinimumShown: boolean
  notices: ReminderNotice[]
}

export interface GiftReminderSettings {
  enabled: boolean
  stages: ReminderStage[]
}

export const REMINDER_LIMITS = { maxStages: 12, maxDaysBefore: 120, maxMinimumOptions: 50, maxPersonalOptions: 99 } as const

export const DEFAULT_GIFT_REMINDERS: GiftReminderSettings = {
  enabled: true,
  stages: [
    { id: 'd25', daysBefore: 25, minimumOptions: 8, isMinimumShown: false, notices: ['notification'] },
    { id: 'd20', daysBefore: 20, minimumOptions: 8, isMinimumShown: true, notices: ['modal_few'] },
    { id: 'd15', daysBefore: 15, minimumOptions: 7, isMinimumShown: true, notices: ['modal_few'] },
    { id: 'd10', daysBefore: 10, minimumOptions: 7, isMinimumShown: true, notices: ['modal_few'] },
    { id: 'd7', daysBefore: 7, minimumOptions: 5, isMinimumShown: true, notices: ['modal_few', 'modal_consequences'] },
    { id: 'd5', daysBefore: 5, minimumOptions: 4, isMinimumShown: true, notices: ['warning', 'modal_few', 'modal_unreachable'] },
  ],
}

/** The stage that applies with this many days left (the closest one not yet passed), or null. */
export function selectReminderStage(stages: readonly ReminderStage[], daysLeft: number): ReminderStage | null {
  const started = stages.filter(stage => daysLeft <= stage.daysBefore)
  return started.reduce<ReminderStage | null>((closest, stage) => (!closest || stage.daysBefore < closest.daysBefore ? stage : closest), null)
}

/** A stage speaks only when the list is short of its minimum and the minimum is below the person's own maximum. */
export function isStageDue(stage: ReminderStage, optionCount: number, personalMaximum: number | null): boolean {
  if (personalMaximum !== null && stage.minimumOptions >= personalMaximum) return false
  return optionCount < stage.minimumOptions
}
