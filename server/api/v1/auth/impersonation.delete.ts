import type { ImpersonationEnd } from '#shared/contracts/account'
import { defineApiHandler } from '#server/core/http/api-handler'
import { findAuthentication } from '#server/modules/auth/authentication'
import { stopImpersonation } from '#server/modules/auth/impersonation-service'

/** Ends the impersonation and restores the admin's own session when it is still valid. */
export default defineApiHandler(async (event): Promise<ImpersonationEnd> => {
  await stopImpersonation(event)
  return { restored: (await findAuthentication(event)) !== null }
})
