import { timingSafeEqual } from 'node:crypto'
import type { H3Event } from 'h3'
import { isSetupComplete } from '#server/core/config/bootstrap-file'
import { readKey } from '#server/core/config/keys-store'
import { ConflictError, UnauthorizedError } from '#server/core/errors/app-errors'
import { enforceRateLimit } from '#server/core/security/rate-limit'

/**
 * The setup belongs to whoever can read the server's logs or its keys volume: every setup request carries the
 * setup code (header X-Setup-Code). Wrong codes are rate limited; once the setup is complete it answers no more.
 */
const SETUP_CODE_HEADER = 'x-setup-code'

function normalizeCode(code: string): Buffer {
  return Buffer.from(code.toUpperCase().replace(/[^A-Z0-9]/g, ''))
}

export function assertSetupPending(): void {
  if (isSetupComplete()) throw new ConflictError('errors.setupDone')
}

export function isSetupCodeCorrect(code: string): boolean {
  const expected = normalizeCode(readKey('SETUP_CODE'))
  const given = normalizeCode(code)
  return given.length === expected.length && timingSafeEqual(given, expected)
}

export async function requireSetupAccess(event: H3Event): Promise<void> {
  assertSetupPending()
  await enforceRateLimit(event, { name: 'setup', limit: 120, windowMs: 10 * 60_000 })
  if (!isSetupCodeCorrect(getRequestHeader(event, SETUP_CODE_HEADER) ?? '')) {
    await enforceRateLimit(event, { name: 'setup-code', limit: 10, windowMs: 10 * 60_000 })
    throw new UnauthorizedError('errors.setupCode')
  }
}
