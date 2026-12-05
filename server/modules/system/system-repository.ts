import type { AdminStats, DatabaseStatus } from '#shared/contracts/admin'
import type { QueryRunner } from '#server/core/database/connection'

export async function readDatabaseStatus(runner: QueryRunner): Promise<DatabaseStatus> {
  const [row] = await runner<{ version: string, sizeBytes: number }[]>`
    SELECT current_setting('server_version') AS version, pg_database_size(current_database()) AS size_bytes`
  return { up: true, version: row?.version ?? null, sizeBytes: row?.sizeBytes ?? null }
}

export async function pingDatabase(runner: QueryRunner): Promise<void> {
  await runner`SELECT 1`
}

/**
 * Aggregate figures only: the admin sees nobody's lists, gifts or reservations. 16.14.1: gifts as people see them (a
 * group of options or a combined gift once; withdrawn ones are no longer on a list), reserved when any of it is.
 */
export async function readAdminStats(runner: QueryRunner): Promise<AdminStats> {
  const [row] = await runner<{
    pending: number
    active: number
    blocked: number
    gifts: number
    reserved: number
    totalValue: number
    splits: number
    mailFailed: number
    imageBytes: number
  }[]>`
    SELECT
      (SELECT count(*) FROM users WHERE role = 'user' AND status = 'pending')::int AS pending,
      (SELECT count(*) FROM users WHERE role = 'user' AND status = 'active')::int AS active,
      (SELECT count(*) FROM users WHERE role = 'user' AND status = 'blocked')::int AS blocked,
      (SELECT count(DISTINCT COALESCE(group_id, id)) FROM gifts WHERE NOT received AND withdrawn_at IS NULL)::int AS gifts,
      (SELECT count(DISTINCT COALESCE(gift.group_id, gift.id)) FROM gifts gift
        JOIN gift_reservations reservation ON reservation.gift_id = gift.id WHERE NOT gift.received AND gift.withdrawn_at IS NULL)::int AS reserved,
      (SELECT COALESCE(SUM(price), 0) FROM gifts WHERE NOT received)::bigint AS total_value,
      (SELECT count(*) FROM split_invitations WHERE status = 'accepted')::int AS splits,
      (SELECT count(*) FROM mail_log WHERE status = 'failed' AND created_at > now() - interval '7 days')::int AS mail_failed,
      (SELECT COALESCE(SUM(bytes), 0) FROM images)::bigint AS image_bytes`
  return {
    users: { pending: row?.pending ?? 0, active: row?.active ?? 0, blocked: row?.blocked ?? 0 },
    gifts: { total: row?.gifts ?? 0, reserved: row?.reserved ?? 0, totalValue: row?.totalValue ?? 0 },
    splits: row?.splits ?? 0,
    mailFailedLast7Days: row?.mailFailed ?? 0,
    imageBytes: row?.imageBytes ?? 0,
  }
}
