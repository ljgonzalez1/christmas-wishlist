import type { QueryRunner } from '#server/core/database/connection'
import type { AuditAction, AuditActor, AuditDetails, AuditTarget } from './audit-actions'

export interface AuditRecord {
  id: string
  action: string
  actorUsername: string | null
  impersonatorUsername: string | null
  targetType: string | null
  targetId: string | null
  ip: string | null
  createdAt: Date
}

export async function insertAuditEntry(
  runner: QueryRunner, actor: AuditActor, action: AuditAction, target: AuditTarget | null, details: AuditDetails | null,
): Promise<void> {
  await runner`
    INSERT INTO audit_log (actor_id, impersonator_id, action, target_type, target_id, details, ip)
    VALUES (${actor.actorId}, ${actor.impersonatorId}, ${action}, ${target?.type ?? null}, ${target?.id ?? null},
            ${details ? runner.json(details) : null}, ${actor.ip})`
}

export async function listRecentAuditEntries(runner: QueryRunner, limit: number): Promise<AuditRecord[]> {
  return await runner<AuditRecord[]>`
    SELECT entry.id::text AS id, entry.action, actor.username AS actor_username, impersonator.username AS impersonator_username,
           entry.target_type, entry.target_id, entry.ip, entry.created_at
      FROM audit_log entry
      LEFT JOIN users actor ON actor.id = entry.actor_id
      LEFT JOIN users impersonator ON impersonator.id = entry.impersonator_id
     ORDER BY entry.created_at DESC LIMIT ${limit}`
}
