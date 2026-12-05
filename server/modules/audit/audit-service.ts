import { TUNING } from '#shared/config/tuning'
import type { AuditEntry } from '#shared/contracts/admin'
import type { ItemList } from '#shared/contracts/common'
import { sanitizeText } from '#shared/text/sanitize-text'
import { sanitizeUsername } from '#shared/text/username'
import { getDatabase } from '#server/core/database/connection'
import { describeError, logger } from '#server/core/logging/logger'
import type { AuditAction, AuditActor, AuditDetails, AuditTarget } from './audit-actions'
import { insertAuditEntry, listRecentAuditEntries, type AuditRecord } from './audit-repository'

const AUDIT_PAGE_SIZE = TUNING.serverModulesAuditAuditService.AUDIT_PAGE_SIZE

/** Records an action. Auditing never breaks the action itself: a failure is only logged. */
export async function recordAudit(actor: AuditActor, action: AuditAction, target: AuditTarget | null = null, details: AuditDetails | null = null): Promise<void> {
  try {
    await insertAuditEntry(getDatabase(), actor, action, target, details)
  }
  catch (error) {
    logger.error('audit entry could not be recorded', { action, error: describeError(error) })
  }
}

function mapToAuditEntry(record: AuditRecord): AuditEntry {
  return {
    id: record.id,
    action: sanitizeText(record.action),
    actorUsername: record.actorUsername ? sanitizeUsername(record.actorUsername) : null,
    impersonatorUsername: record.impersonatorUsername ? sanitizeUsername(record.impersonatorUsername) : null,
    targetType: record.targetType ? sanitizeText(record.targetType) : null,
    targetId: record.targetId ? sanitizeText(record.targetId) : null,
    ip: record.ip ? sanitizeText(record.ip) : null,
    createdAt: record.createdAt.toISOString(),
  }
}

export async function listRecentAudit(): Promise<ItemList<AuditEntry>> {
  const records = await listRecentAuditEntries(getDatabase(), AUDIT_PAGE_SIZE)
  return { items: records.map(mapToAuditEntry) }
}
