import { AppError } from '#server/core/errors/app-errors'
import { convertToHttpError } from '#server/core/http/api-handler'
import { isHealthPath } from '#server/core/http/health-paths'
import { getRequestHost, isHostAllowed } from '#server/core/http/hosts'

/**
 * Hosts of the frontend, the API and the photos (all of them while the setup is not complete). Any other Host gets
 * 421 before reaching a route. Health checks are exempt: Docker and the sentinel call them on internal addresses.
 */
export default defineEventHandler((event) => {
  if (isHealthPath(event.path)) return
  if (!isHostAllowed(getRequestHost(event))) throw convertToHttpError(event, new AppError(421, 'errors.host'))
})
