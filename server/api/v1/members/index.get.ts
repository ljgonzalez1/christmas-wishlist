import type { FamilyMember } from '#shared/contracts/account'
import type { ItemList } from '#shared/contracts/common'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { buildViewer } from '#server/modules/auth/auth-context'
import { requireMember } from '#server/modules/auth/access-guards'
import { listFamily } from '#server/modules/members/member-queries'

export default defineApiHandler(async (event): Promise<ItemList<FamilyMember>> => {
  const auth = await requireMember(event)
  preventCaching(event)
  return { items: await listFamily(buildViewer(auth)) }
})
