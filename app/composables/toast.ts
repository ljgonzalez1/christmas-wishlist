import { TUNING } from '#shared/config/tuning'
import type { Ref } from 'vue'
import { sanitizeText } from '#shared/text/sanitize-text'

export type ToastKind = 'success' | 'error' | 'info'

export interface Toast {
  id: number
  kind: ToastKind
  message: string
}

export interface ToastController {
  showSuccess(message: string): void
  showError(message: string): void
  showInfo(message: string): void
  dismissToast(toastId: number): void
}

const VISIBLE_TOASTS = TUNING.appComposablesToast.VISIBLE_TOASTS
const DURATION_MS: Record<ToastKind, number> = { success: 4500, info: 4500, error: 7000 }
let lastToastId = 0

/** Ephemeral notices; they only exist in the browser (SSR renders none, so hydration never differs). */
export function useToastList(): Ref<Toast[]> {
  return useState<Toast[]>('ln-toasts', () => [])
}

export function useToast(): ToastController {
  const toasts = useToastList()

  function dismissToast(toastId: number): void {
    toasts.value = toasts.value.filter(toast => toast.id !== toastId)
  }

  function showToast(kind: ToastKind, message: string): void {
    if (import.meta.server || !message) return
    const toast: Toast = { id: ++lastToastId, kind, message: sanitizeText(message) }
    toasts.value = [...toasts.value.slice(1 - VISIBLE_TOASTS), toast]
    setTimeout(() => dismissToast(toast.id), DURATION_MS[kind])
  }

  return {
    showSuccess: message => showToast('success', message),
    showError: message => showToast('error', message),
    showInfo: message => showToast('info', message),
    dismissToast,
  }
}
