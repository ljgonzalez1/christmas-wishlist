import { TUNING } from '../config/tuning'
import { removeHiddenCharacters } from './invisible-characters'

/**
 * Request data cleaned on both sides of the wire (before the browser sends it and as soon as the API reads it):
 * control and invisible characters go, text becomes NFC, prototype keys are dropped and oversized structures are
 * refused. Secrets typed by a person (passwords, keys) travel exactly as typed. Trimming and length rules belong to
 * the validation schemas.
 */
export class PayloadRejectedError extends Error {
  constructor(readonly reason: 'tooDeep' | 'tooLarge') {
    super(`Payload rejected: ${reason}`)
    this.name = 'PayloadRejectedError'
  }
}

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(['__proto__', 'constructor', 'prototype'])
/** Keys whose text is a secret: never altered */
const RAW_KEY_PATTERN = /password|secret|apikey|pepper/i
const { MAX_DEPTH, MAX_NODES } = TUNING.sharedTextPayloadSanitizer

interface WalkState {
  nodes: number
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object') return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

function cleanValue(value: unknown, isRaw: boolean, depth: number, state: WalkState): unknown {
  state.nodes += 1
  if (state.nodes > MAX_NODES) throw new PayloadRejectedError('tooLarge')
  if (depth > MAX_DEPTH) throw new PayloadRejectedError('tooDeep')
  if (typeof value === 'string') return isRaw ? value : removeHiddenCharacters(value)
  if (Array.isArray(value)) return value.map(item => cleanValue(item, isRaw, depth + 1, state))
  if (!isPlainRecord(value)) return value
  const cleaned: Record<string, unknown> = {}
  for (const [key, item] of Object.entries(value)) {
    if (FORBIDDEN_KEYS.has(key)) continue
    cleaned[removeHiddenCharacters(key)] = cleanValue(item, isRaw || RAW_KEY_PATTERN.test(key), depth + 1, state)
  }
  return cleaned
}

/** A JSON-like request body or query, cleaned (throws PayloadRejectedError when it is too deep or too big). */
export function cleanRequestPayload<TValue>(value: TValue): TValue {
  return cleanValue(value, false, 0, { nodes: 0 }) as TValue
}

/** Whether a form field holds a secret that must travel exactly as typed. */
export function isRawPayloadKey(key: string): boolean {
  return RAW_KEY_PATTERN.test(key)
}
