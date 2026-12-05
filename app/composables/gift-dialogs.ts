import type { Ref } from 'vue'
import type { Gift, GiftGroupRef, GiftGroupSummary } from '#shared/contracts/gift'

export interface GiftDetailDialog {
  isOpen: boolean
  giftId: string | null
  /** The copy the card showed: what the dialog shows when the gift cannot be fetched (read-only, offline) */
  preview: Gift | null
}

export interface GiftEditorDialog {
  isOpen: boolean
  /** null = a new gift */
  gift: Gift | null
  /** A photo dropped anywhere on the page opens the editor with it */
  initialPhoto: File | null
  /** "Add an option" from a group: the new gift starts as an option of it */
  presetGroup: GiftGroupSummary | null
  /** The admin edits a member's gift for them (16.6): every field, through the admin's API */
  asAdmin: boolean
}

/** A group of options opened from its card: its options are fetched again (the card's copies show meanwhile). */
export interface GiftGroupDialog {
  isOpen: boolean
  group: GiftGroupRef | null
  preview: Gift[]
}

export function useGiftGroupDialog() {
  const dialog: Ref<GiftGroupDialog> = useState<GiftGroupDialog>('ln-gift-group', () => ({ isOpen: false, group: null, preview: [] }))
  return {
    dialog,
    openGiftGroup(group: GiftGroupRef, preview: Gift[] = []): void {
      dialog.value = { isOpen: true, group, preview }
    },
    closeGiftGroup(): void {
      dialog.value = { isOpen: false, group: null, preview: [] }
    },
  }
}

/** The gift detail dialog, opened from any card. */
export function useGiftDetailDialog() {
  const dialog: Ref<GiftDetailDialog> = useState<GiftDetailDialog>('ln-gift-detail', () => ({ isOpen: false, giftId: null, preview: null }))
  return {
    dialog,
    openGiftDetail(giftId: string, preview: Gift | null = null): void {
      dialog.value = { isOpen: true, giftId, preview }
    },
    closeGiftDetail(): void {
      dialog.value = { isOpen: false, giftId: null, preview: null }
    },
  }
}

/** The create/edit gift dialog (the page-wide photo drop zone opens it too). */
export function useGiftEditorDialog() {
  const dialog: Ref<GiftEditorDialog> = useState<GiftEditorDialog>('ln-gift-editor', () => ({ isOpen: false, gift: null, initialPhoto: null, presetGroup: null, asAdmin: false }))
  return {
    dialog,
    openGiftCreation(initialPhoto: File | null = null, presetGroup: GiftGroupSummary | null = null): void {
      dialog.value = { isOpen: true, gift: null, initialPhoto, presetGroup, asAdmin: false }
    },
    openGiftEditing(gift: Gift, asAdmin = false): void {
      dialog.value = { isOpen: true, gift, initialPhoto: null, presetGroup: null, asAdmin }
    },
    closeGiftEditor(): void {
      dialog.value = { isOpen: false, gift: null, initialPhoto: null, presetGroup: null, asAdmin: false }
    },
  }
}

/** Every view that shows gifts watches this version and reloads when a change was made elsewhere. */
export function useGiftListVersion() {
  const version = useState<number>('ln-gifts-version', () => 0)
  return {
    version,
    invalidateGiftLists(): void {
      version.value++
    },
  }
}
