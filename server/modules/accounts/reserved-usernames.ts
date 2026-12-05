import { isReservedUsername } from '#shared/text/username'
import { ValidationError } from '#server/core/errors/app-errors'
import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import { listReservedSegments } from '../infrastructure/reserved-segments'

/**
 * Nobody may be called like a path of the site (a page "/<name>" would be hidden) or like its staff. The paths
 * come from the build and from the network settings in force, never from a fixed list.
 */
export function isUsernameReserved(username: string, reservedSegments: readonly string[] = listReservedSegments()): boolean {
  return isReservedUsername(username, reservedSegments)
}

export function assertUsernameNotReserved(username: string, field: string, reservedSegments?: readonly string[]): void {
  if (isUsernameReserved(username, reservedSegments)) throw new ValidationError({ [field]: createDeferredMessage('validation.usernameReserved') })
}
