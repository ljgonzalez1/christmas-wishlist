import type { FamilyMember, OwnAccount } from '#shared/contracts/account'
import type { MemberPage } from '#shared/contracts/gift'
import { PUBLIC_ID_PATTERN } from '#shared/text/identifiers'
import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { readRouteParameter } from '#server/core/http/input'
import { buildViewer } from '#server/modules/auth/auth-context'
import { requireMember } from '#server/modules/auth/access-guards'
import { getMemberPage } from '#server/modules/members/member-queries'

/** A member's profile (within the family) and the gifts the viewer may see. */
export default defineApiHandler(async (event): Promise<MemberPage<FamilyMember | OwnAccount>> => {
  const auth = await requireMember(event)
  preventCaching(event)
  return await getMemberPage(buildViewer(auth), readRouteParameter(event, 'publicId', PUBLIC_ID_PATTERN))
})
