import type { Gift } from '#shared/contracts/gift'
import { describePartPicks, resolveSetChoice, type SetPick } from '#shared/domain/gift-set-choice'
import { describeTakeChoice, type UnitChoice } from '#shared/domain/gift-units'
import { isApiError } from '~/services/api/api-error'
import { buildSetParts, convertToChoiceParts, describePicksTotal, isElementOffered, type SetAlternative, type SetPart } from '~/utils/gift-sets'
import { isReadOnlyConnection, useConnectionState } from './connectivity'
import { useConfirmDialog } from './confirm-dialog'
import { useGiftSetAmounts } from './gift-set-amounts'
import { useGiftGroupDialog, useGiftListVersion } from './gift-dialogs'
import { useI18n } from './i18n'
import { useGiftGroupService, useGiftService } from './services'
import { useSiteSettings } from './site-settings'
import { useToast } from './toast'

/**
 * The open combined gift (16.8.0; alternatives with units: 16.9.0): its parts and elements (fetched again; the card's
 * copies meanwhile and offline), what the giver chooses in each choice (between its min and max alternatives), how
 * they share an alternative's units among its elements ("3 among B and C"), how many whole sets, and giving or giving
 * back the set. Every change waits for the server and reloads every gift view.
 */
export function useGiftSetPicker() {
  const { dialog, closeGiftGroup } = useGiftGroupDialog()
  const { version, invalidateGiftLists } = useGiftListVersion()
  const giftService = useGiftService()
  const groupService = useGiftGroupService()
  const settings = useSiteSettings()
  const connection = useConnectionState()
  const toast = useToast()
  const { requestConfirmation } = useConfirmDialog()
  const { translate, formatMoney } = useI18n()
  const elements = ref<Gift[]>([])
  /** Units of each element for ONE set (an alternative of one element gets all its units when chosen) */
  const shares = ref<Record<string, number>>({})
  const sets = ref(1)
  const isBusy = ref(false)
  const isSet = computed(() => dialog.value.isOpen && dialog.value.group?.kind === 'set')

  const parts = computed<SetPart[]>(() => buildSetParts(elements.value))
  const units = computed(() => elements.value[0]?.units ?? null)
  const choice = computed<UnitChoice | null>(() => {
    const current = units.value
    if (!current || current.free === null || current.held > 0) return null
    const state = { quantity: current.quantity, reservedTotal: current.quantity - current.free, heldByViewer: 0 }
    return describeTakeChoice(state, { quantityMode: settings.value.quantityMode, partialOk: current.partialOk })
  })
  const picks = computed<SetPick[]>(() => Object.entries(shares.value).filter(([, count]) => count > 0).map(([giftId, count]) => ({ giftId, units: count })))
  const result = computed(() => resolveSetChoice(convertToChoiceParts(parts.value), picks.value))
  const packAmounts = useGiftSetAmounts(elements, result)
  const isValid = computed(() => !!choice.value && result.value.kind === 'valid' && sets.value >= choice.value.min && sets.value <= choice.value.max
    && packAmounts.isComplete.value)
  const total = computed(() => (result.value.kind === 'valid' ? describePicksTotal(elements.value, result.value.items, sets.value, packAmounts.amounts.value) : null))

  function readPicks(part: SetPart) {
    return describePartPicks(convertToChoiceParts([part])[0]!)
  }

  function listOffered(alternative: SetAlternative): Gift[] {
    return alternative.elements.filter(isElementOffered)
  }

  function isAlternativeChosen(part: SetPart, alternative: SetAlternative): boolean {
    if (readPicks(part).isIncluded) return true
    return listOffered(alternative).some(element => (shares.value[element.id] ?? 0) > 0)
  }

  /** Units still to share in an alternative of several elements (0 when its picks add up). */
  function readShareLeft(alternative: SetAlternative): number {
    return alternative.units - listOffered(alternative).reduce((sum, element) => sum + (shares.value[element.id] ?? 0), 0)
  }

  function clearAlternative(base: Record<string, number>, alternative: SetAlternative): Record<string, number> {
    const cleared = new Set(alternative.elements.map(element => element.id))
    return Object.fromEntries(Object.entries(base).filter(([id]) => !cleared.has(id)))
  }

  /** Chosen, an alternative starts with all its units on its first element (the giver may share them out). */
  function fillAlternative(next: Record<string, number>, alternative: SetAlternative): Record<string, number> {
    const first = listOffered(alternative)[0]
    return first ? { ...next, [first.id]: alternative.units } : next
  }

  /** A choice of one works like a radio button; otherwise up to its maximum. */
  function toggleAlternative(part: SetPart, alternative: SetAlternative): void {
    const partPicks = readPicks(part)
    if (partPicks.isIncluded) return
    if (isAlternativeChosen(part, alternative)) {
      shares.value = clearAlternative(shares.value, alternative)
      return
    }
    const chosenCount = part.alternatives.filter(candidate => isAlternativeChosen(part, candidate)).length
    if (partPicks.max === 1) {
      const cleared = part.alternatives.reduce((next, other) => clearAlternative(next, other), shares.value)
      shares.value = fillAlternative(cleared, alternative)
    }
    else if (chosenCount < partPicks.max) shares.value = fillAlternative(shares.value, alternative)
  }

  /** One element's units of a shared alternative (never past the alternative's units). */
  function setShare(alternative: SetAlternative, giftId: string, count: number): void {
    const others = alternative.units - readShareLeft(alternative) - (shares.value[giftId] ?? 0)
    shares.value = { ...shares.value, [giftId]: Math.max(0, Math.min(count, alternative.units - others)) }
  }

  /** Parts that are always included and share units start filled (the giver may change the mix). */
  function prepareIncludedShares(): void {
    let next: Record<string, number> = {}
    for (const part of parts.value) {
      if (!readPicks(part).isIncluded) continue
      for (const alternative of part.alternatives) if (listOffered(alternative).length > 1) next = fillAlternative(next, alternative)
    }
    shares.value = next
    packAmounts.clearAmounts()
  }

  async function loadElements(): Promise<void> {
    const group = dialog.value.group
    if (!group) return
    try {
      const loaded = (await giftService.searchGifts({ group: group.id, scope: 'all' })).items
      if (!loaded.length) closeGiftGroup()
      else {
        elements.value = loaded
        prepareIncludedShares()
      }
    }
    catch (error) {
      if (!isReadOnlyConnection(connection.value) && !(isApiError(error) && error.isUnreachable())) toast.showError(translate('common.unknownError'))
    }
  }

  async function runCommand(request: () => Promise<unknown>, success: string): Promise<void> {
    isBusy.value = true
    try {
      await request()
      toast.showSuccess(success)
      prepareIncludedShares()
    }
    catch (error) {
      toast.showError(isApiError(error) ? Object.values(error.fieldErrors)[0] ?? error.message : translate('common.unknownError'))
    }
    finally {
      invalidateGiftLists()
      isBusy.value = false
    }
  }

  async function giveSet(): Promise<void> {
    const group = dialog.value.group
    if (!group || !isValid.value) return
    const isConfirmed = await requestConfirmation({
      title: translate('gift.reserveConfirmTitle'),
      message: translate('sets.confirmMsg', { count: sets.value, group: group.name, owner: elements.value[0]?.ownerName ?? '', total: formatMoney(total.value ?? 0) }),
      confirmLabel: translate('gift.reserve'),
    })
    const amounts = packAmounts.listClaimAmounts()
    const claim = { sets: sets.value, picks: picks.value, ...(amounts.length ? { amounts } : {}) }
    if (isConfirmed) await runCommand(() => groupService.claimSet(group.id, claim), translate('gift.reserved'))
  }

  async function giveBack(): Promise<void> {
    const group = dialog.value.group
    if (!group) return
    const isConfirmed = await requestConfirmation({
      title: translate('gift.releaseConfirmTitle'), message: translate('sets.releaseMsg'), confirmLabel: translate('gift.release'), isDanger: true,
    })
    if (isConfirmed) await runCommand(() => groupService.releaseGroup(group.id), translate('gift.released'))
  }

  watch(() => [isSet.value, dialog.value.group?.id] as const, ([isOpen]) => {
    elements.value = isOpen ? [...dialog.value.preview] : []
    prepareIncludedShares()
    if (isOpen) void loadElements()
  }, { immediate: true })
  watch(choice, (next) => {
    sets.value = next?.min ?? 1
  }, { immediate: true })
  watch(version, () => {
    if (isSet.value) void loadElements()
  })

  return {
    dialog, isSet, elements, parts, units, choice, shares, sets, isBusy, isValid, total, readPicks, isAlternativeChosen, toggleAlternative,
    setShare, readShareLeft, giveSet, giveBack, closeGiftGroup, packAmounts,
  }
}
