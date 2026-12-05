import { getAppConfig } from '../config/app-config'

/** One image, two roles: "app" serves the site; "sentinel" only watches the database, the API and the pages. */
export type ProcessRole = 'app' | 'sentinel'

export function readProcessRole(): ProcessRole {
  return getAppConfig().ROLE
}

export function isSentinelProcess(): boolean {
  return readProcessRole() === 'sentinel'
}
