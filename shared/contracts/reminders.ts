import type { ReminderNotice } from '../domain/gift-reminders'

/** The reminder stage speaking to the person now (its minimum is null when the admin keeps it hidden). */
export interface ActiveReminder {
  stageId: string
  daysBefore: number
  minimumOptions: number | null
  /** One-time modals not shown yet, in order */
  pendingModals: Extract<ReminderNotice, `modal_${string}`>[]
  /** The warning banner stays while the stage applies and the list is short */
  showsWarning: boolean
}

export interface ReminderStatus {
  daysLeft: number
  optionCount: number
  reminder: ActiveReminder | null
}
