import type { Gift } from '#shared/contracts/gift'
import { describeTakeChoice, type UnitChoice } from '#shared/domain/gift-units'
import { isApiError } from '~/services/api/api-error'
import { sortGroupOptions } from '~/utils/gift-entries'
import { isReadOnlyConnection, useConnectionState } from './connectivity'
import { useConfirmDialog } from './confirm-dialog'
import { useGiftGroupDialog, useGiftListVersion } from './gift-dialogs'
import { useI18n } from './i18n'
import { useGiftGroupService, useGiftService } from './services'
import { useSiteSettings } from './site-settings'
import { useToast } from './toast'

/**
 * The open group of options: its options (fetched again; the card's copies meanwhile and offline), what a giver may
 * choose (one of them, some units, or exactly what is left when the group goes all together), the picks, and taking
 * or giving back the group. Every change waits for the server and reloads every gift view.
 */
export function useGiftGroupPicker() {
  const { dialog, closeGiftGroup } = useGiftGroupDialog()
  const { version, invalidateGiftLists } = useGiftListVersion()
  const giftService = useGiftService()
  const groupService = useGiftGroupService()
  const settings = useSiteSettings()
  const connection = useConnectionState()
  const toast = useToast()
  const { requestConfirmation } = useConfirmDialog()
  const { translate } = useI18n()
  const options = ref<Gift[]>([])
  const picks = reactive<Record<string, number>>({})
  const isBusy = ref(false)

  const first = computed(() => options.value[0] ?? null)
  const units = computed(() => first.value?.units ?? null)
  const choice = computed<UnitChoice | null>(() => {
    const current = units.value
    if (!current || current.free === null) return null
    const state = { quantity: current.quantity, reservedTotal: current.quantity - current.free, heldByViewer: current.held }
    return describeTakeChoice(state, { quantityMode: settings.value.quantityMode, partialOk: current.partialOk })
  })
  const pickedTotal = computed(() => Object.values(picks).reduce((sum, count) => sum + count, 0))
  const isPickValid = computed(() => !!choice.value && pickedTotal.value >= choice.value.min && pickedTotal.value <= choice.value.max)
  const heldOptions = computed(() => options.value.filter(option => option.reservation?.reservedByMe))

  function resetPicks(): void {
    for (const key of Object.keys(picks)) Reflect.deleteProperty(picks, key)
  }

  async function loadOptions(): Promise<void> {
    const group = dialog.value.group
    if (!group) return
    try {
      const loaded = (await giftService.searchGifts({ group: group.id, scope: 'all' })).items
      // Completed by others while the list hides what they claimed: nothing is left to choose
      if (!loaded.length) closeGiftGroup()
      else options.value = sortGroupOptions(loaded)
    }
    catch (error) {
      // Offline or in maintenance the options the page already had stay (read-only): nothing to report
      if (!isReadOnlyConnection(connection.value) && !(isApiError(error) && error.isUnreachable())) toast.showError(translate('common.unknownError'))
    }
  }

  function readPick(option: Gift): number {
    return picks[option.id] ?? 0
  }

  /** Each option may take what the others leave of the total. */
  function readOptionMax(option: Gift): number {
    return Math.max(0, (choice.value?.max ?? 0) - (pickedTotal.value - readPick(option)))
  }

  /** One option at a time when a single unit is chosen; otherwise a count per option. */
  function setPick(giftId: string, count: number): void {
    if (choice.value?.max === 1) resetPicks()
    if (count > 0) picks[giftId] = count
    else Reflect.deleteProperty(picks, giftId)
  }

  async function runCommand(request: () => Promise<unknown>, success: string): Promise<boolean> {
    isBusy.value = true
    try {
      await request()
      toast.showSuccess(success)
      invalidateGiftLists()
      resetPicks()
      return true
    }
    catch (error) {
      const detail = isApiError(error) ? Object.values(error.fieldErrors)[0] ?? error.message : translate('common.unknownError')
      toast.showError(detail)
      invalidateGiftLists()
      return false
    }
    finally {
      isBusy.value = false
    }
  }

  async function submitPicks(): Promise<void> {
    const group = dialog.value.group
    if (!group || !isPickValid.value) return
    const owner = first.value?.ownerName ?? ''
    const isConfirmed = await requestConfirmation({
      title: translate('gift.reserveConfirmTitle'),
      message: translate('groups.confirmMsg', { count: pickedTotal.value, group: group.name, owner }),
      confirmLabel: translate('gift.reserve'),
    })
    if (!isConfirmed) return
    const chosen = Object.entries(picks).map(([giftId, quantity]) => ({ giftId, quantity }))
    await runCommand(() => groupService.reserveOptions(group.id, chosen), translate('gift.reserved'))
  }

  /** The owner moves an option up (-1) or down (+1): shown at once, saved, and every view reloads (16.6.1). */
  async function moveOption(index: number, step: -1 | 1): Promise<void> {
    const group = dialog.value.group
    const target = index + step
    if (!group || isBusy.value || target < 0 || target >= options.value.length) return
    const previous = options.value
    const next = [...previous]
    const [moved] = next.splice(index, 1)
    if (!moved) return
    next.splice(target, 0, moved)
    options.value = next.map((option, position) => ({ ...option, optionPosition: position }))
    isBusy.value = true
    try {
      await groupService.sortOptions(group.id, next.map(option => option.id))
      invalidateGiftLists()
    }
    catch (error) {
      options.value = previous
      toast.showError(isApiError(error) ? error.message : translate('common.unknownError'))
    }
    finally {
      isBusy.value = false
    }
  }

  async function releaseAll(): Promise<void> {
    const group = dialog.value.group
    if (!group) return
    const isConfirmed = await requestConfirmation({
      title: translate('gift.releaseConfirmTitle'), message: translate('groups.releaseMsg'), confirmLabel: translate('gift.release'), isDanger: true,
    })
    if (isConfirmed) await runCommand(() => groupService.releaseGroup(group.id), translate('gift.released'))
  }

  watch(() => [dialog.value.isOpen, dialog.value.group?.id] as const, ([isOpen]) => {
    resetPicks()
    options.value = sortGroupOptions(dialog.value.preview)
    // A set is GiftSetModal's (16.8.0)
    if (isOpen && dialog.value.group?.kind !== 'set') void loadOptions()
  }, { immediate: true })
  watch(version, () => {
    if (dialog.value.isOpen && dialog.value.group?.kind !== 'set') void loadOptions()
  })

  return { dialog, options, units, choice, picks, pickedTotal, isPickValid, heldOptions, isBusy, setPick, submitPicks, releaseAll, moveOption, readPick, readOptionMax, closeGiftGroup }
}
