import type { ActionResult, ItemList } from '#shared/contracts/common'
import type { GiftGroupSummary } from '#shared/contracts/gift'
import type { z } from '#shared/validation/primitives'
import type { groupReservationSchema } from '#shared/validation/gift'
import type { SetClaimInput, SetStructureInput } from '#shared/validation/gift-sets'
import type { ApiClient } from '../api/api-client'

export type OptionPicks = z.input<typeof groupReservationSchema>['picks']

/** Groups of options ("alternatives") and sets (16.8.0): the owner's list, renaming, making a set, choosing and giving. */
export interface GiftGroupService {
  listOwnGroups(): Promise<ItemList<GiftGroupSummary>>
  renameGroup(groupId: string, name: string): Promise<ActionResult>
  /** The options in the owner's order (gift ids; 16.6.1) */
  sortOptions(groupId: string, order: string[]): Promise<ActionResult>
  /** Units of each chosen option, together within what the group has left */
  reserveOptions(groupId: string, picks: OptionPicks): Promise<ActionResult>
  /** Everything the viewer holds of the group (a whole set, 16.8.0) */
  releaseGroup(groupId: string): Promise<ActionResult>
  /** 16.8.0: give a set (how many, and the elements chosen in its choices) */
  claimSet(groupId: string, claim: SetClaimInput): Promise<ActionResult>
  /** 16.8.0: how the owner makes a set (or turns it back into options) */
  saveStructure(groupId: string, structure: SetStructureInput): Promise<ActionResult>
}

function buildGroupPath(groupId: string, suffix = ''): string {
  return `/gift-groups/${encodeURIComponent(groupId)}${suffix}`
}

export function createGiftGroupService(api: ApiClient): GiftGroupService {
  return {
    listOwnGroups: () => api.get<ItemList<GiftGroupSummary>>('/gift-groups'),
    renameGroup: (groupId, name) => api.patch<ActionResult>(buildGroupPath(groupId), { name }),
    sortOptions: (groupId, order) => api.put<ActionResult>(buildGroupPath(groupId, '/order'), { order }),
    reserveOptions: (groupId, picks) => api.post<ActionResult>(buildGroupPath(groupId, '/reservation'), { picks }),
    releaseGroup: groupId => api.delete<ActionResult>(buildGroupPath(groupId, '/reservation')),
    claimSet: (groupId, claim) => api.post<ActionResult>(buildGroupPath(groupId, '/set-claim'), claim),
    saveStructure: (groupId, structure) => api.put<ActionResult>(buildGroupPath(groupId, '/structure'), structure),
  }
}
