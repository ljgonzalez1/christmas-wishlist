import { createHash, randomUUID } from 'node:crypto'
import type { H3Event } from 'h3'
import { REQUEST_KEY_HEADER, isRequestKey } from '#shared/http/request-key'
import { NotFoundError } from '../errors/app-errors'

/**
 * 16.13.1: what a keyed write creates gets an id derived from its request key, its owner and its operation. Sent
 * again — its answer was lost, even when that happened AFTER the save (the answer failed to build), or the server
 * restarted meanwhile — the same id is found already saved and its answer is built again: nothing is created twice,
 * no photo is stored again. Without a key the id is random, as before. The database keeps the id unique anyway.
 */
export function deriveCreatedId(event: H3Event, ownerId: string, operation: string): string {
  const key = getRequestHeader(event, REQUEST_KEY_HEADER)
  if (!isRequestKey(key)) return randomUUID()
  const bytes = createHash('sha256').update(`${operation}\n${ownerId}\n${key}`).digest().subarray(0, 16)
  // Shaped as a random (version 4) UUID, like every other id
  bytes[6] = (bytes[6]! & 0x0F) | 0x40
  bytes[8] = (bytes[8]! & 0x3F) | 0x80
  const hex = bytes.toString('hex')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

/** Creates it unless an earlier try already did (then answers what exists). */
export async function createOnce<TResult>(readCreated: () => Promise<TResult>, create: () => Promise<void>): Promise<TResult> {
  const existing = await readCreated().catch((error: unknown) => {
    if (error instanceof NotFoundError) return null
    throw error
  })
  if (existing !== null) return existing
  await create()
  return await readCreated()
}
