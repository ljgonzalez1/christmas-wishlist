import type { PublicSettings } from '#shared/contracts/settings'
import { siteSettingsSchema } from '#shared/validation/admin-site'
import { isValidMaintenanceEnd } from '#shared/domain/maintenance-timer'
import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import { ValidationError } from '#server/core/errors/app-errors'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { recordAudit } from '#server/modules/audit/audit-service'
import { reactToArtSettings } from '#server/modules/card-art/art-service'
import { getSiteSettings, updateSiteSettings } from '#server/modules/settings/site-settings-service'
import { getPublicSettings } from '#server/modules/system/public-settings-service'

/** Changes only the site settings sent (registration, releases, sessions, maintenance, dates, language, time zone, reveal, fields and what may still change, card colors, install). */
export default defineApiHandler(async (event): Promise<PublicSettings> => {
  const auth = await requireAdmin(event)
  const body = await readValidatedJson(event, siteSettingsSchema)
  const before = await getSiteSettings()
  // A new end of maintenance: at most 2 days ahead (16.7.0); the end already saved may be sent back as it is
  if (body.maintenanceUntil && !isValidMaintenanceEnd(body.maintenanceUntil, Date.now(), before.maintenanceUntil)) {
    throw new ValidationError({ maintenanceUntil: createDeferredMessage('validation.maintenanceUntil') })
  }
  await updateSiteSettings(body)
  // Company colors on or off, or gift card links hidden or shown: the cards are drawn again in the background
  await reactToArtSettings(before, await getSiteSettings())
  await recordAudit(buildRequestActor(event, auth), 'settings_updated', { type: 'settings', id: 'site' }, {
    registrationMode: body.registrationMode ?? null, allowRelease: body.allowRelease ?? null, maintenance: body.maintenance ?? null, maintenanceUntil: body.maintenanceUntil ?? null, allowGiverReveal: body.allowGiverReveal ?? null,
    giftEditRules: body.giftEditRules ? 'changed' : null, giftRequestModes: body.giftRequestModes ? 'changed' : null,
  })
  return await getPublicSettings()
})
