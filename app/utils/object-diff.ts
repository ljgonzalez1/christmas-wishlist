/**
 * What changed between two versions of a plain object, as the smallest nested object: only changed leaves are
 * kept (arrays count as one value). Sent with PATCH so a form transmits its changes, not the whole record again.
 */
export type ChangeSet = Record<string, unknown>

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function areEqual(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right)
}

/** Nested changes of `edited` against `original` (an empty object when nothing changed). */
export function computeChanges(original: object, edited: object): ChangeSet {
  const before = original as Record<string, unknown>
  const after = edited as Record<string, unknown>
  const changes: ChangeSet = {}
  for (const key of Object.keys(after)) {
    const previous = before[key]
    const next = after[key]
    if (isPlainObject(previous) && isPlainObject(next)) {
      const nested = computeChanges(previous, next)
      if (Object.keys(nested).length) changes[key] = nested
    }
    else if (!areEqual(previous, next)) {
      changes[key] = next
    }
  }
  return changes
}

export function hasChanges(changes: ChangeSet): boolean {
  return Object.keys(changes).length > 0
}
