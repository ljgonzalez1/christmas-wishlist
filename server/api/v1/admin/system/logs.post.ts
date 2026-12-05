import type { LogCopyView } from '#shared/contracts/admin'
import { z } from 'zod'
import { ARCHIVE_NAME_PATTERN, LOG_FILE_NAME } from '#server/core/logging/log-file'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { publishLogFile } from '#server/modules/logs/log-publication-service'

const logCopySchema = z.strictObject({
  name: z.string().max(80).refine(name => name === LOG_FILE_NAME || ARCHIVE_NAME_PATTERN.test(name)),
})

/** Copies a file of the log to the photo address under a random uuid; the admin's browser opens or downloads it. */
export default defineApiHandler(async (event): Promise<LogCopyView> => {
  await requireAdmin(event)
  const { name } = await readValidatedJson(event, logCopySchema)
  setResponseHeader(event, 'cache-control', 'no-store')
  return await publishLogFile(name)
})
