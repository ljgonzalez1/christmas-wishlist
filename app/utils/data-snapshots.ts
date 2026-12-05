import { toRaw } from 'vue'

/**
 * The last answer of each page's data in this tab (16.4), so going back to a page shows it at once while it is asked
 * again (composables/cached-data.ts). Kept in memory only, per account, never on the server (where it would mix
 * requests); signing out forgets everything.
 */
const MAX_SNAPSHOTS = 80
const snapshots = new Map<string, unknown>()

export function readSnapshot<TData>(key: string): TData | undefined {
  if (import.meta.server || !snapshots.has(key)) return undefined
  // A structured copy: the page may change its data in place without touching the kept one
  return structuredClone(snapshots.get(key)) as TData
}

export function keepSnapshot(key: string, data: unknown): void {
  if (import.meta.server || data === undefined || data === null) return
  try {
    snapshots.delete(key)
    snapshots.set(key, structuredClone(toRaw(data)))
  }
  catch {
    // Not cloneable (should not happen with API answers): simply not kept
    return
  }
  while (snapshots.size > MAX_SNAPSHOTS) snapshots.delete(snapshots.keys().next().value as string)
}

export function forgetSnapshots(): void {
  snapshots.clear()
}
