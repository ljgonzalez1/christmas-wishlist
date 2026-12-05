import { parseAddressRanges } from '#shared/network/address-ranges'
import { normalizeOriginEntry } from '#shared/network/origins'

/* How list fields store what was typed (null = not valid). */

function isAddressRange(value: string): boolean {
  return parseAddressRanges([value]).invalid.length === 0
}

/** An address, a range or a named group ("docker", "private", "loopback"). */
export function normalizeProxyEntry(entry: string): string | null {
  const value = entry.trim().toLowerCase()
  return value && isAddressRange(value) ? value : null
}

/** "*", a range or named group, or an origin (normalised like the site addresses). */
export function normalizeCorsEntry(entry: string): string | null {
  const value = entry.trim().toLowerCase()
  if (!value) return null
  return isAddressRange(value) ? value : normalizeOriginEntry(value)
}
