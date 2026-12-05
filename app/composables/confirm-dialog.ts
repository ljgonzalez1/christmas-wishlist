import type { Ref } from 'vue'

export interface ConfirmationRequest {
  title: string
  message?: string
  confirmLabel?: string
  isDanger?: boolean
  /** Requires typing an exact text (e.g. the username of the account to delete) */
  typedConfirmation?: { label: string, expected: string } | null
  /** Optional reason field (it goes into the e-mail to the person affected) */
  reasonLabel?: string | null
}

export interface ConfirmationDialog extends Required<ConfirmationRequest> {
  isOpen: boolean
  reason: string
}

const CLOSED_DIALOG: ConfirmationDialog = {
  isOpen: false, title: '', message: '', confirmLabel: '', isDanger: false, typedConfirmation: null, reasonLabel: null, reason: '',
}

let resolvePending: ((isConfirmed: boolean) => void) | null = null

/** The page-wide confirmation dialog: one question at a time, answered through a promise. */
export function useConfirmDialog() {
  const dialog: Ref<ConfirmationDialog> = useState<ConfirmationDialog>('ln-confirm', () => ({ ...CLOSED_DIALOG }))

  /** Asks the person; resolves true when confirmed. A pending question is answered "no" first. */
  function requestConfirmation(request: ConfirmationRequest): Promise<boolean> {
    resolvePending?.(false)
    dialog.value = { ...CLOSED_DIALOG, ...request, isOpen: true }
    return new Promise((resolve) => {
      resolvePending = resolve
    })
  }

  function settleConfirmation(isConfirmed: boolean): void {
    dialog.value = { ...dialog.value, isOpen: false }
    resolvePending?.(isConfirmed)
    resolvePending = null
  }

  /** The reason typed in the last dialog (read right after it was confirmed). */
  function readConfirmationReason(): string {
    return dialog.value.reason
  }

  return { dialog, requestConfirmation, settleConfirmation, readConfirmationReason }
}
