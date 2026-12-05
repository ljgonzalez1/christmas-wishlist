import { buildMemberPath } from '#shared/constants/routes'
import type { ReminderStage } from '#shared/domain/gift-reminders'
import { getDatabase } from '#server/core/database/connection'
import { describeError, logger } from '#server/core/logging/logger'
import { findAccountById } from '../accounts/account-repository'
import { buildAccountRecipient } from '../mail/mail-recipients'
import { sendMailWithOutcome } from '../mail/mail-sender'
import { buildOptionsReminderMail } from '../mail/messages/member-mails'
import { getSiteSettings } from '../settings/site-settings-service'
import { deleteOldMemberMails, insertMemberMail, listReminderMailTargets, lockMemberMails, markMemberMailFailed } from './member-mail-repository'

/**
 * The add-options reminder by e-mail (16.9.0): only in the stages where the admin ticked "e-mail", to every active
 * member short of the stage's minimum (and whose own "most gift options" does not cancel it), at most one a day (the
 * site's day) per person. Always a recommendation: the message says nothing on a list is promised.
 */
async function claimTodaysReminder(userId: string, minimum: number, timeZone: string): Promise<number | null> {
  return await getDatabase().begin(async (transaction) => {
    await lockMemberMails(transaction, userId)
    const stillDue = (await listReminderMailTargets(transaction, minimum, timeZone)).some(target => target.userId === userId)
    return stillDue ? await insertMemberMail(transaction, { userId, kind: 'reminder', sentBy: null, subject: 'options_reminder' }) : null
  })
}

async function remindOne(userId: string, count: number, stage: ReminderStage, daysLeft: number, timeZone: string): Promise<boolean> {
  const account = await findAccountById(getDatabase(), userId)
  if (!account?.email) return false
  const mailId = await claimTodaysReminder(userId, stage.minimumOptions, timeZone)
  if (mailId === null) return false
  const message = buildOptionsReminderMail(buildAccountRecipient(account), {
    daysLeft, minimum: stage.isMinimumShown ? stage.minimumOptions : null, count, listPath: buildMemberPath(account.publicId),
  })
  const delivery = await sendMailWithOutcome(message)
  if (delivery.status === 'sent' || delivery.status === 'logged') return true
  await markMemberMailFailed(getDatabase(), mailId)
  return false
}

export async function sendDueReminderMails(stage: ReminderStage, daysLeft: number): Promise<number> {
  const { timeZone } = await getSiteSettings()
  await deleteOldMemberMails(getDatabase())
  let sent = 0
  for (const target of await listReminderMailTargets(getDatabase(), stage.minimumOptions, timeZone)) {
    try {
      if (await remindOne(target.userId, target.count, stage, daysLeft, timeZone)) sent++
    }
    catch (error) {
      logger.warn('options reminder e-mail not sent', { error: describeError(error) })
    }
  }
  if (sent) logger.info('options reminder e-mails sent', { count: sent, stage: stage.id })
  return sent
}
