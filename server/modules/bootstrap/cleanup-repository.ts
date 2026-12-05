import { ALERTS } from '#shared/config/alerts'
import type { QueryRunner } from '#server/core/database/connection'

/** Rows that outlived their purpose (expired links, old logs, closed sessions…). */
export async function deleteExpiredRecords(runner: QueryRunner): Promise<void> {
  await runner`DELETE FROM email_verifications WHERE expires_at < now() - interval '1 day'`
  await runner`DELETE FROM password_reset_requests WHERE expires_at < now() - interval '1 day'`
  await runner`DELETE FROM pending_email_changes WHERE expires_at < now() - interval '1 day'`
  await runner`DELETE FROM pending_password_changes WHERE expires_at < now() - interval '1 day'`
  await runner`DELETE FROM sessions WHERE expires_at < now() - interval '1 day' OR revoked_at < now() - interval '7 days'`
  // A device that kept refusing pushes (ten in a row) is forgotten; it subscribes again on its next visit
  await runner`DELETE FROM push_subscriptions WHERE failures >= 10`
  await runner`DELETE FROM cooldowns WHERE last_hit_at < now() - interval '1 day'`
  await runner`DELETE FROM rate_limits WHERE window_start < now() - interval '1 day'`
  await runner`DELETE FROM mail_log WHERE created_at < now() - interval '90 days'`
  await runner`DELETE FROM audit_log WHERE created_at < now() - interval '365 days'`
  await runner`DELETE FROM notifications WHERE created_at < now() - interval '180 days'`
  await runner`DELETE FROM system_alerts WHERE resolved_at < now() - make_interval(days => ${ALERTS.resolvedRetentionDays})`
  await runner`DELETE FROM alert_mails WHERE sent_at < now() - interval '2 days'`
}

export async function expireSplitInvitations(runner: QueryRunner): Promise<void> {
  await runner`UPDATE split_invitations SET status = 'expired' WHERE status = 'pending' AND expires_at < now()`
}
