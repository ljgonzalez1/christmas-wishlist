import type { KeyRotated } from '#shared/contracts/infrastructure'
import { keyRotationSchema } from '#shared/validation/infrastructure'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { recordAudit } from '#server/modules/audit/audit-service'
import { assertCurrentPassword } from '#server/modules/credentials/password-change-service'
import { rotateKey } from '#server/modules/infrastructure/key-rotation-service'

/** Replaces the signing key or the settings key (asks for the admin's password again). */
export default defineApiHandler(async (event): Promise<KeyRotated> => {
  const auth = await requireAdmin(event)
  const { name, value, currentPassword } = await readValidatedJson(event, keyRotationSchema)
  await assertCurrentPassword(auth.account, currentPassword)
  await recordAudit(buildRequestActor(event, auth), 'infrastructure_updated', { type: 'settings', id: `key:${name}` })
  return await rotateKey(name, value)
})
