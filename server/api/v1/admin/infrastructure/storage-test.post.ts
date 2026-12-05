import { BUCKET_ROLES, type ConnectionCheck } from '#shared/contracts/infrastructure'
import { storageReplacementTestSchema } from '#shared/validation/infrastructure'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { enforceRateLimit } from '#server/core/security/rate-limit'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { fillSavedStorageSecret } from '#server/modules/infrastructure/infrastructure-service'
import { checkStorage } from '#server/modules/storage/file-store'
import { getStorageBuckets } from '#server/modules/storage/storage-config'

/** Writes, reads back and deletes a small file in the storage typed (nothing is saved; empty secret = the saved one). */
export default defineApiHandler(async (event): Promise<ConnectionCheck> => {
  await requireAdmin(event)
  // Each test opens a connection to a typed address: limited so the panel cannot be used to scan a network
  await enforceRateLimit(event, { name: 'infrastructure-test', limit: 30, windowMs: 10 * 60_000 })
  const { connection } = await readValidatedJson(event, storageReplacementTestSchema)
  return await checkStorage(fillSavedStorageSecret(connection), getStorageBuckets(), BUCKET_ROLES)
})
