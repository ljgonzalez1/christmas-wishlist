import { defineApiHandler, preventCaching } from '#server/core/http/api-handler'
import { buildViewer } from '#server/modules/auth/auth-context'
import { requireMember } from '#server/modules/auth/access-guards'
import type { PersonalDataExport } from '#shared/contracts/account'
import { exportPersonalData } from '#server/modules/profile/profile-service'

/** Download of my data (profile, my gifts, my extra gifts); never who reserved mine. */
export default defineApiHandler(async (event): Promise<PersonalDataExport> => {
  const auth = await requireMember(event)
  preventCaching(event)
  setResponseHeader(event, 'content-disposition', `attachment; filename="lista-navidena-${auth.account.username}.json"`)
  return await exportPersonalData(auth.account, buildViewer(auth))
})
