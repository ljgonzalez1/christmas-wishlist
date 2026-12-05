import { ForbiddenError } from '#server/core/errors/app-errors'
import { getSiteSettings } from './site-settings-service'

/** The admin may forbid taking claims back (reservations and money pledges): the buttons disappear as well. */
export async function assertReleaseAllowed(): Promise<void> {
  if (!(await getSiteSettings()).allowRelease) throw new ForbiddenError('errors.releaseDisabled')
}
