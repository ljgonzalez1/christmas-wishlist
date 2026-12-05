import type { InfrastructureView } from '#shared/contracts/infrastructure'
import { siteIdentitySchema } from '#shared/validation/admin-site'
import { getDatabase } from '#server/core/database/connection'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { recordAudit } from '#server/modules/audit/audit-service'
import { getInfrastructureView } from '#server/modules/infrastructure/infrastructure-service'
import { saveSiteIdentity } from '#server/modules/settings/site-identity-service'
import { clearSiteSettingsCache } from '#server/modules/settings/site-settings-service'

/** The site's name and description per language, search engines and bots. */
export default defineApiHandler(async (event): Promise<InfrastructureView> => {
  const auth = await requireAdmin(event)
  await saveSiteIdentity(getDatabase(), await readValidatedJson(event, siteIdentitySchema))
  clearSiteSettingsCache()
  await recordAudit(buildRequestActor(event, auth), 'infrastructure_updated', { type: 'settings', id: 'identity' })
  return await getInfrastructureView()
})
