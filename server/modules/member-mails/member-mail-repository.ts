import type { QueryRunner } from '#server/core/database/connection'

/** E-mails sent to members one by one (16.9.0), counted per person: the admin's messages and the reminders. */
export type MemberMailKind = 'admin' | 'reminder'

/** When each member's admin messages that still count were sent. */
export async function listAdminMailTimes(runner: QueryRunner, userIds: readonly string[], since: Date): Promise<Map<string, number[]>> {
  const rows = await runner<{ userId: string, createdAt: Date }[]>`
    SELECT user_id, created_at FROM member_mails
     WHERE kind = 'admin' AND status = 'sent' AND created_at >= ${since} AND user_id = ANY(${userIds as string[]}::uuid[])`
  const times = new Map<string, number[]>()
  for (const row of rows) times.set(row.userId, [...times.get(row.userId) ?? [], row.createdAt.getTime()])
  return times
}

/** Only one sender counts a member's messages at a time (until the transaction ends). */
export async function lockMemberMails(runner: QueryRunner, userId: string): Promise<void> {
  await runner`SELECT pg_advisory_xact_lock(hashtextextended(${`member-mails:${userId}`}, 0))`
}

export async function insertMemberMail(runner: QueryRunner, mail: { userId: string, kind: MemberMailKind, sentBy: string | null, subject: string }): Promise<number> {
  const [row] = await runner<{ id: number }[]>`
    INSERT INTO member_mails (user_id, kind, sent_by, subject, status) VALUES (${mail.userId}, ${mail.kind}, ${mail.sentBy}, ${mail.subject}, 'sent')
    RETURNING id::int AS id`
  return row!.id
}

/** It could not leave: it does not count. */
export async function markMemberMailFailed(runner: QueryRunner, id: number): Promise<void> {
  await runner`UPDATE member_mails SET status = 'failed' WHERE id = ${id}`
}

/**
 * Active members short of a reminder stage's minimum, with an e-mail and no reminder e-mail since the local day began.
 * 16.14.1: their wishes are counted as their list shows them (a group of options or a combined gift once).
 */
export async function listReminderMailTargets(runner: QueryRunner, minimum: number, timeZone: string): Promise<{ userId: string, count: number }[]> {
  return await runner<{ userId: string, count: number }[]>`
    SELECT account.id AS user_id, wishes.count
      FROM users account JOIN user_settings settings ON settings.user_id = account.id
      CROSS JOIN LATERAL (SELECT count(DISTINCT COALESCE(gift.group_id, gift.id))::int AS count FROM gifts gift
                           WHERE gift.owner_id = account.id AND NOT gift.received AND gift.withdrawn_at IS NULL) wishes
     WHERE account.role = 'user' AND account.status = 'active' AND account.email IS NOT NULL
       AND (settings.max_gift_options IS NULL OR ${minimum} < settings.max_gift_options) AND wishes.count < ${minimum}
       AND NOT EXISTS (SELECT 1 FROM member_mails mail WHERE mail.user_id = account.id AND mail.kind = 'reminder' AND mail.status = 'sent'
                        AND mail.created_at >= (date_trunc('day', now() AT TIME ZONE ${timeZone}) AT TIME ZONE ${timeZone}))`
}

/** Keeps a year of history. */
export async function deleteOldMemberMails(runner: QueryRunner): Promise<void> {
  await runner`DELETE FROM member_mails WHERE created_at < now() - interval '400 days'`
}
