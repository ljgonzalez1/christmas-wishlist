import { BUCKET_ROLES, type ConnectionCheck } from '#shared/contracts/infrastructure'
import { storageTestSchema } from '#shared/validation/infrastructure'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { requireSetupAccess } from '#server/modules/setup/setup-guard'
import { checkStorage } from '#server/modules/storage/file-store'

/** Writes, reads back and deletes a small file in each of the four buckets of the storage typed (nothing is saved). */
export default defineApiHandler(async (event): Promise<ConnectionCheck> => {
  await requireSetupAccess(event)
  const { connection, buckets } = await readValidatedJson(event, storageTestSchema)
  return await checkStorage(connection, buckets, BUCKET_ROLES)
})
