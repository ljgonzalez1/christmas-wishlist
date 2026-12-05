import type { ActiveReminder, ReminderStatus } from '#shared/contracts/reminders'
import { isStageDue, selectReminderStage, type ReminderNotice, type ReminderStage } from '#shared/domain/gift-reminders'
import { computeEventCountdown } from '#shared/i18n/countdown'
import { getDatabase } from '#server/core/database/connection'
import { NotFoundError } from '#server/core/errors/app-errors'
import type { Account } from '../accounts/account-types'
import { getSiteSettings } from '../settings/site-settings-service'
import { countOpenWishes, deleteOldSeasons, insertStageNotifications, listSeenNotices, markNoticeSeen } from './reminder-repository'
import { getGiftReminderSettings } from './reminder-settings'
import { sendDueReminderMails } from '../member-mails/reminder-mail-service'

type ModalNotice = ActiveReminder['pendingModals'][number]

interface Season {
  daysLeft: number
  year: number
}

async function readSeason(): Promise<Season> {
  const site = await getSiteSettings()
  const countdown = computeEventCountdown(site.eventDate, Date.now(), site.timeZone)
  return { daysLeft: countdown.days, year: countdown.year }
}

function isModalNotice(notice: ReminderNotice): notice is ModalNotice {
  return notice.startsWith('modal_')
}

async function describeReminder(account: Account, stage: ReminderStage, season: Season): Promise<ActiveReminder> {
  const seen = await listSeenNotices(getDatabase(), account.id, season.year, stage.id)
  return {
    stageId: stage.id,
    daysBefore: stage.daysBefore,
    minimumOptions: stage.isMinimumShown ? stage.minimumOptions : null,
    pendingModals: stage.notices.filter(isModalNotice).filter(notice => !seen.includes(notice)),
    showsWarning: stage.notices.includes('warning'),
  }
}

async function findDueStage(account: Account, optionCount: number, daysLeft: number): Promise<ReminderStage | null> {
  const settings = await getGiftReminderSettings()
  if (!settings.enabled || account.role !== 'user') return null
  const stage = selectReminderStage(settings.stages, daysLeft)
  return stage && isStageDue(stage, optionCount, account.maxGiftOptions) ? stage : null
}

/** What the member's pages should show now (nothing at all when no stage is due). */
export async function getReminderStatus(account: Account): Promise<ReminderStatus> {
  const [season, optionCount] = await Promise.all([readSeason(), countOpenWishes(getDatabase(), account.id)])
  const stage = await findDueStage(account, optionCount, season.daysLeft)
  return { daysLeft: season.daysLeft, optionCount, reminder: stage ? await describeReminder(account, stage, season) : null }
}

/** @throws NotFoundError when the stage is not the one applying now (an old page, or the admin changed the stages). */
export async function markReminderSeen(account: Account, stageId: string, notice: ModalNotice): Promise<void> {
  const season = await readSeason()
  const stage = selectReminderStage((await getGiftReminderSettings()).stages, season.daysLeft)
  if (stage?.id !== stageId || !stage.notices.includes(notice)) throw new NotFoundError()
  await markNoticeSeen(getDatabase(), account.id, season.year, stageId, notice)
}

/**
 * Hourly: the bell notification of the current stage for everyone it applies to, once per stage and season; and
 * (16.9.0) the e-mail, at most once a day per person, in the stages where the admin asked for it.
 */
export async function sendDueReminderNotifications(): Promise<void> {
  const settings = await getGiftReminderSettings()
  const season = await readSeason()
  await deleteOldSeasons(getDatabase(), season.year)
  const stage = settings.enabled ? selectReminderStage(settings.stages, season.daysLeft) : null
  if (!stage) return
  if (stage.notices.includes('notification')) {
    await getDatabase().begin(async (transaction) => {
      await insertStageNotifications(transaction, { season: season.year, stageId: stage.id, minimumOptions: stage.minimumOptions, daysLeft: season.daysLeft })
    })
  }
  if (stage.notices.includes('email') && season.daysLeft >= 0) await sendDueReminderMails(stage, season.daysLeft)
}
