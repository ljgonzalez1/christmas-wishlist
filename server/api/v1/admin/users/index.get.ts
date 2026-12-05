import type { AdminAccountView } from '#shared/contracts/admin'
import type { ItemList } from '#shared/contracts/common'
import { accountListQuerySchema } from '#shared/validation/admin-accounts'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { readValidatedQuery } from '#server/core/http/input'
import { buildViewer } from '#server/modules/auth/auth-context'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { listMemberAccounts } from '#server/modules/membership/admin-accounts-service'

/** Member accounts (the admin never appears in this list). */
export default defineApiHandler(async (event): Promise<ItemList<AdminAccountView>> => {
  const auth = await requireAdmin(event)
  preventCaching(event)
  const query = readValidatedQuery(event, accountListQuerySchema)
  return { items: await listMemberAccounts(query.status, query.search ?? null, buildViewer(auth)) }
})
