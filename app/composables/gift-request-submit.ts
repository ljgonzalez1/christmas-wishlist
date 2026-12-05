import type { Gift } from '#shared/contracts/gift'
import { createRequestKey } from '#shared/http/request-key'
import { listEntryRecommendations } from '~/utils/gift-request/checks'
import type { DraftEntry, PackDraft, RequestDraft } from '~/utils/gift-request/draft'
import { buildChoicePack, buildPackParts, describePackName, listPackGifts } from '~/utils/gift-request/pack-structure'
import { buildEntryRequest, type EntryPlace } from '~/utils/gift-request/requests'
import { isOptionsPack } from '~/utils/gift-request/visibility'
import { saveGiftPhotos } from '~/utils/gift-photo-plan'
import { useI18n } from './i18n'
import { useGiftGroupService, useGiftService } from './services'
import { useSiteSettings } from './site-settings'

/**
 * 16.14.0: saving the request, one gift at a time through the same API the form always used (each with its main photo,
 * then its other photos), then — for a pack — its parts and whole sets at once. Every gift keeps its request key and,
 * once created, is not created again: a retry after a lost answer continues where it stopped. Leaving after a failure
 * may take back what was already created.
 */
export function useGiftRequestSubmission() {
  const giftService = useGiftService()
  const groupService = useGiftGroupService()
  const settings = useSiteSettings()
  const { translate, describeGiftName } = useI18n()
  const created = new Map<string, Gift>()
  const keys = new Map<string, string>()
  let structured: string | null = null
  let photoFailures = 0

  function readKey(entryKey: string): string {
    const known = keys.get(entryKey)
    if (known) return known
    const key = createRequestKey()
    keys.set(entryKey, key)
    return key
  }

  async function createEntry(entry: DraftEntry, place: EntryPlace): Promise<Gift> {
    const known = created.get(entry.key)
    if (known) return known
    const [main, ...more] = entry.values.kind === 'item' ? entry.photos : []
    const gift = await giftService.createGift(buildEntryRequest(entry, settings.value, place), main?.upload ?? null, readKey(entry.key))
    created.set(entry.key, gift)
    const mainId = gift.photos[0]?.id ?? null
    if (main && more.length) {
      const calls = {
        arrange: async (order: string[]) => { await giftService.sortGiftPhotos(gift.id, order) },
        add: async (upload: NonNullable<typeof main.upload>) => (await giftService.addGiftPhoto(gift.id, upload)).photoId,
      }
      photoFailures += await saveGiftPhotos(calls, mainId ? [mainId] : [], [{ ...main, savedId: mainId, upload: mainId ? null : main.upload }, ...more])
    }
    return gift
  }

  /** Every gift of the pack (an ordinary one first: it starts the pack), then its parts and its whole sets. */
  async function createPack(pack: PackDraft, name: string): Promise<Gift> {
    const [first, ...rest] = listPackGifts(pack)
    if (!first) throw new Error('empty pack')
    const opening = await createEntry(first, { kind: 'newGroup', name, groupKind: 'set' })
    const groupId = opening.group!.id
    for (const entry of rest) await createEntry(entry, { kind: 'group', groupId })
    if (structured !== groupId) {
      const ids = new Map([...created.entries()].map(([key, gift]) => [key, gift.id]))
      const sets = pack.rule.mode === 'all' ? pack.rule.sets : 1
      await groupService.saveStructure(groupId, { kind: 'set', parts: buildPackParts(pack, ids), quantity: sets, partialOk: pack.partialOk })
      structured = groupId
    }
    return opening
  }

  function describeEntry(entry: DraftEntry): string {
    const name = entry.values.name.trim()
    if (name) return name
    const store = entry.values.kind === 'giftcard' ? entry.values.store.trim() : ''
    return store || describeGiftName({ name: null, kind: entry.values.kind })
  }

  /** One gift card among several, or the options of a group without repetition: a pack with one choice. */
  async function createOptions(draft: RequestDraft): Promise<Gift> {
    const options = draft.options
    if (isOptionsPack(draft)) return await createPack(buildChoicePack(draft.entries, options.total), options.name.trim())
    const [first, ...rest] = draft.entries
    const units = { quantity: options.total, partialOk: options.partialOk }
    const opening = await createEntry(first!, options.choice === 'new'
      ? { kind: 'newGroup', name: options.name.trim(), groupKind: 'options', ...units }
      : { kind: 'group', groupId: options.groupId!, ...units })
    for (const entry of rest) await createEntry(entry, { kind: 'group', groupId: opening.group!.id })
    return opening
  }

  async function createCards(draft: RequestDraft): Promise<Gift> {
    if (draft.entries.length === 1) return await createEntry(draft.entries[0]!, { kind: 'alone' })
    const pack = buildChoicePack(draft.entries, 1)
    const names = draft.entries.map(describeEntry).join(' / ')
    return await createPack(pack, translate('giftRequest.cardsName', { names }).slice(0, 120))
  }

  async function createAll(draft: RequestDraft): Promise<Gift> {
    if (draft.mode === 'options') return await createOptions(draft)
    if (draft.mode === 'cards') return await createCards(draft)
    if (draft.mode === 'pack') return await createPack(draft.pack, draft.pack.name.trim() || describePackName(draft.pack, describeEntry))
    const entry = draft.entries[0]!
    const place = draft.mode === 'addToSet' && draft.setPlace
      ? { kind: 'group' as const, groupId: draft.setPlace.group.id, partId: draft.setPlace.partId === 'optional' ? null : draft.setPlace.partId, optionalPart: draft.setPlace.partId === 'optional' }
      : { kind: 'alone' as const }
    return await createEntry(entry, place)
  }

  /** Records on each new gift the recommended fields it was kept without (its editor does not ask again). */
  async function recordRecommendations(entries: readonly DraftEntry[]): Promise<void> {
    for (const entry of entries) {
      const gift = created.get(entry.key)
      const fields = listEntryRecommendations(entry, settings.value)
      if (gift && fields.length) await giftService.markRecommendationsSeen(gift.id, fields).catch(() => undefined)
    }
  }

  /** Takes back the gifts already created (leaving after a failed save). */
  async function discardCreated(): Promise<void> {
    for (const gift of [...created.values()].reverse()) await giftService.deleteGift(gift.id).catch(() => undefined)
    clear()
  }

  function clear(): void {
    created.clear()
    keys.clear()
    structured = null
    photoFailures = 0
  }

  return {
    createAll, recordRecommendations, discardCreated, clear, describeEntry,
    hasCreated: () => created.size > 0,
    readPhotoFailures: () => photoFailures,
  }
}
