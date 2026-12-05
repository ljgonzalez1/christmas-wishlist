import type { Gift } from '#shared/contracts/gift'
import { sanitizeText } from '#shared/text/sanitize-text'
import type { GiftRecord } from './gift-types'

function cleanText(value: string | null): string | null {
  return sanitizeText(value) || null
}

/**
 * Where a gift sits: on its own, an option of a group (16.6.1: in its owner's order) or an element of a set in one of
 * its parts (16.8.0).
 */
export function describeGroupPlace(record: GiftRecord): Pick<Gift, 'group' | 'optionPosition' | 'part' | 'alternative'> {
  if (!record.groupId) return { group: null, optionPosition: null, part: null, alternative: null }
  const kind = record.groupKind === 'set' ? 'set' : 'options'
  const part = kind === 'set' && record.partId
    ? {
        id: record.partId, label: cleanText(record.partLabel), position: record.partPosition ?? 0,
        pickMin: record.partPickMin ?? 1, pickMax: record.partPickMax ?? 1,
      }
    : null
  const alternative = part && record.alternativeId
    ? { id: record.alternativeId, position: record.alternativePosition ?? 0, units: record.alternativeUnits ?? 1 }
    : null
  return { group: { id: record.groupId, name: cleanText(record.groupName) ?? '', kind }, optionPosition: record.optionPosition, part, alternative }
}
