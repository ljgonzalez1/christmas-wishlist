import { createDeferredMessage as message } from '../i18n/deferred-messages'
import type { z } from './primitives'

/** Where a gift goes among the owner's groups (moved out of gift.ts in 16.11.1, when it grew past its size). */
interface Grouping {
  kind?: 'item' | 'money' | 'giftcard'
  groupId?: string | null
  newGroupName?: string | null
  newGroupKind?: 'options' | 'set'
  partId?: string | null
  optionalPart?: boolean
}

/**
 * One place at a time. Money and gift cards are never options of a group; 16.14.0: they may be elements of a pack (a
 * new one, or one of the owner's: the server checks that it is a pack).
 */
export function checkGrouping(gift: Grouping, context: z.RefinementCtx): void {
  if (gift.groupId && gift.newGroupName) context.addIssue({ code: 'custom', path: ['newGroupName'], message: message('validation.groupChoice') })
  const isNonItem = gift.kind !== undefined && gift.kind !== 'item'
  if (isNonItem && gift.newGroupName && gift.newGroupKind !== 'set') context.addIssue({ code: 'custom', path: ['groupId'], message: message('validation.groupOnlyItems') })
  // A part is one of an existing set's: never with a new group
  if (gift.partId && !gift.groupId) context.addIssue({ code: 'custom', path: ['partId'], message: message('validation.groupChoice') })
  // 16.11.1: an optional part is a new part of an existing set
  if (gift.optionalPart && (!gift.groupId || gift.partId)) context.addIssue({ code: 'custom', path: ['partId'], message: message('validation.groupChoice') })
}
