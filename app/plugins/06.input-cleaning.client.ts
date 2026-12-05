import { TUNING } from '#shared/config/tuning'
import { useI18n } from '~/composables/i18n'
import { useToast } from '~/composables/toast'
import { cleanTypedInput, isCleanableField } from '~/utils/live-input-cleaning'

const NOTICE_INTERVAL_MS = TUNING.appPluginsInputCleaning.NOTICE_INTERVAL_MS

/**
 * First sanitising layer: every text field is cleaned as it is typed or pasted (before v-model reads it, the listener
 * runs in the capture phase). Fields that refuse a caret position (e-mail, URL) are cleaned without moving it; a
 * failure leaves the text as typed, and the request and server layers still clean it.
 */
export default defineNuxtPlugin(() => {
  const toast = useToast()
  const { translate } = useI18n()
  let lastNoticeAt = 0

  function restoreCaret(field: HTMLInputElement | HTMLTextAreaElement, caret: number | null): void {
    if (caret === null) return
    try {
      field.setSelectionRange(caret, caret)
    }
    catch {
      // e-mail and URL fields do not expose a selection: the caret stays where the browser puts it
    }
  }

  function announceRemoval(): void {
    if (Date.now() - lastNoticeAt < NOTICE_INTERVAL_MS) return
    lastNoticeAt = Date.now()
    toast.showInfo(translate('common.hiddenCharactersRemoved'))
  }

  function cleanField(event: Event): void {
    const field = event.target
    if (!isCleanableField(field) || (event instanceof InputEvent && event.isComposing)) return
    try {
      const caret = field.selectionStart
      const cleaned = cleanTypedInput(field.value, caret)
      if (!cleaned.hasChanged) return
      field.value = cleaned.value
      restoreCaret(field, cleaned.caret)
      announceRemoval()
    }
    catch {
      // Never block typing: the text goes on as typed and the next layers clean it
    }
  }

  document.addEventListener('input', cleanField, { capture: true })
  document.addEventListener('compositionend', cleanField, { capture: true })
})
