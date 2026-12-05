import type { QueryRunner } from '#server/core/database/connection'
import type { ReminderNotice } from '#shared/domain/gift-reminders'

/**
 * Own wishes that still count as options: not received, not withdrawn (claims are never looked at). 16.14.1: a group
 * of options or a combined gift counts once, whatever it holds (it counts while one of its gifts is still open).
 */
export async function countOpenWishes(runner: QueryRunner, userId: string): Promise<number> {
  const [row] = await runner<{ total: number }[]>`
    SELECT count(DISTINCT COALESCE(group_id, id))::int AS total FROM gifts WHERE owner_id = ${userId} AND NOT received AND withdrawn_at IS NULL`
  return row?.total ?? 0
}

export async function listSeenNotices(runner: QueryRunner, userId: string, season: number, stageId: string): Promise<ReminderNotice[]> {
  const rows = await runner<{ notice: ReminderNotice }[]>`
    SELECT notice FROM reminder_notices_seen WHERE user_id = ${userId} AND season = ${season} AND stage_id = ${stageId}`
  return rows.map(row => row.notice)
}

/** Idempotent: seeing the same notice twice changes nothing. */
export async function markNoticeSeen(runner: QueryRunner, userId: string, season: number, stageId: string, notice: ReminderNotice): Promise<void> {
  await runner`
    INSERT INTO reminder_notices_seen (user_id, season, stage_id, notice) VALUES (${userId}, ${season}, ${stageId}, ${notice})
    ON CONFLICT (user_id, season, stage_id, notice) DO NOTHING`
}

export interface StageNotification {
  season: number
  stageId: string
  minimumOptions: number
  daysLeft: number
}

/**
 * One statement per stage: every active member short of the minimum (and whose own maximum does not cancel the
 * stage) who was not told yet gets the "seen" mark and, in the same transaction, the bell notification.
 */
export async function insertStageNotifications(runner: QueryRunner, stage: StageNotification): Promise<void> {
  const marked = await runner<{ userId: string }[]>`
    INSERT INTO reminder_notices_seen (user_id, season, stage_id, notice)
    SELECT account.id, ${stage.season}, ${stage.stageId}, 'notification'
      FROM users account JOIN user_settings settings ON settings.user_id = account.id
     WHERE account.role = 'user' AND account.status = 'active'
       AND (settings.max_gift_options IS NULL OR ${stage.minimumOptions} < settings.max_gift_options)
       AND (SELECT count(DISTINCT COALESCE(gift.group_id, gift.id)) FROM gifts gift
             WHERE gift.owner_id = account.id AND NOT gift.received AND gift.withdrawn_at IS NULL) < ${stage.minimumOptions}
    ON CONFLICT (user_id, season, stage_id, notice) DO NOTHING
    RETURNING user_id`
  if (marked.length === 0) return
  await runner`
    INSERT INTO notifications (user_id, kind, reason)
    SELECT marked.user_id, 'options_reminder', ${String(stage.daysLeft)} FROM unnest(${marked.map(row => row.userId)}::uuid[]) AS marked(user_id)`
}

export async function deleteOldSeasons(runner: QueryRunner, currentSeason: number): Promise<void> {
  await runner`DELETE FROM reminder_notices_seen WHERE season < ${currentSeason - 1}`
}
