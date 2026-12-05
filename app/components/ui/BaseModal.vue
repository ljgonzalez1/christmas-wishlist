<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import { isBeyondProtectedZone, measureCloseDuration, measureProtectedMargin } from '~/utils/modal-dismiss'
import { createPanelSnapshot } from '~/utils/modal-snapshot'

/**
 * Accessible modal on a native <dialog> (top layer, trapped focus, Esc). Server rendering always outputs it closed
 * and empty: it only opens in the browser, so nothing differs while hydrating.
 * 16.11.0: a mouse click just outside does not close it (an invisible margin around it: utils/modal-dismiss.ts); a
 * tap outside does, and the ✕ and Esc always do. Closing fades the modal and the blurred layer together, then the
 * dialog closes (instantly with animations off or reduced). What fades is a still copy of the modal as it was
 * (utils/modal-snapshot.ts): the page may forget the modal's data the moment it closes.
 */
type ModalSize = 'sm' | 'md' | 'lg' | 'xl'

const props = withDefaults(defineProps<{ open: boolean, title: string, size?: ModalSize, dismissible?: boolean }>(), { size: 'md', dismissible: true })
const emit = defineEmits<{ close: [] }>()
const { translate } = useI18n()
const dialogElement = ref<HTMLDialogElement | null>(null)
const panelElement = ref<HTMLElement | null>(null)
const titleId = useId()
const WIDTH_CLASSES: Record<ModalSize, string> = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl' }
/** Fading out (a still copy of the modal) until the dialog really closes */
const isClosing = ref(false)
let closingTimer: ReturnType<typeof setTimeout> | null = null
let snapshot: HTMLElement | null = null
/** Where the last press began: beyond the protected zone, and with what */
let pressStart: { isBeyond: boolean, pointerType: string } | null = null

function dropSnapshot(): void {
  if (closingTimer) clearTimeout(closingTimer)
  closingTimer = null
  snapshot?.remove()
  snapshot = null
  isClosing.value = false
}

function finishClosing(): void {
  dropSnapshot()
  if (dialogElement.value?.open) dialogElement.value.close()
}

/** Called before the modal's content goes: copies it, then fades the copy and the blurred layer out. */
function startClosing(panel: HTMLElement | null): void {
  const element = dialogElement.value
  const duration = measureCloseDuration(document.documentElement, window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  if (!element || !panel || !duration) return
  const still = createPanelSnapshot(panel)
  snapshot = still.copy
  element.appendChild(snapshot)
  still.restoreScroll()
  isClosing.value = true
  closingTimer = setTimeout(finishClosing, duration)
}

function syncDialogState(): void {
  const element = dialogElement.value
  if (!element) return
  if (props.open) {
    dropSnapshot()
    if (!element.open) element.showModal()
  }
  else if (element.open && !isClosing.value) {
    finishClosing()
  }
}

// The copy is taken BEFORE the content is removed ("pre" runs ahead of the render)
watch(() => props.open, (isOpen) => {
  if (!isOpen && dialogElement.value?.open && !isClosing.value) startClosing(panelElement.value)
}, { flush: 'pre' })
watch(() => props.open, () => nextTick(syncDialogState))
onMounted(syncDialogState)
onBeforeUnmount(finishClosing)

function requestClose(): void {
  if (props.dismissible && !isClosing.value) emit('close')
}

function isBeyondPanel(event: MouseEvent, pointerType: string): boolean {
  const panel = panelElement.value?.getBoundingClientRect()
  if (!panel) return true
  const margin = measureProtectedMargin(pointerType, { width: window.innerWidth, height: window.innerHeight })
  return isBeyondProtectedZone({ x: event.clientX, y: event.clientY }, panel, margin)
}

function rememberPress(event: PointerEvent): void {
  pressStart = { isBeyond: event.target === dialogElement.value && isBeyondPanel(event, event.pointerType), pointerType: event.pointerType }
}

/** Only a press that began and ended outside the modal and its protected margin closes it. */
function closeOnBackdropClick(event: MouseEvent): void {
  const start = pressStart
  pressStart = null
  if (event.target !== dialogElement.value || !start?.isBeyond) return
  if (isBeyondPanel(event, start.pointerType)) requestClose()
}
</script>

<template>
  <dialog
    ref="dialogElement"
    :aria-labelledby="titleId"
    class="ln-modal ln-modal-height m-auto w-[calc(100%-2*var(--modal-gap))] overflow-visible bg-transparent p-0 text-fg"
    :class="[WIDTH_CLASSES[size], isClosing ? 'is-closing' : '']"
    @cancel.prevent="requestClose"
    @pointerdown="rememberPress"
    @click="closeOnBackdropClick"
  >
    <div
      v-if="open"
      ref="panelElement"
      class="ln-modal-panel glass-strong ln-modal-height flex flex-col overflow-hidden animate-float-in"
    >
      <header class="flex items-start gap-2 border-b border-line-soft px-3 py-2 sm:gap-3 sm:px-6 sm:py-3">
        <h2
          :id="titleId"
          class="title-display min-w-0 flex-1 text-fluid-h2"
        >
          {{ title }}
        </h2>
        <button
          v-if="dismissible"
          type="button"
          class="btn btn-ghost btn-icon -mr-1 size-10 min-h-10"
          :aria-label="translate('common.close')"
          @click="requestClose"
        >
          <LottieIcon name="close" />
        </button>
      </header>
      <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 sm:px-6 sm:py-4">
        <slot />
      </div>
      <footer
        v-if="$slots.footer"
        class="flex flex-wrap items-center justify-end gap-2 border-t border-line-soft px-3 py-2 sm:px-6 sm:py-3"
      >
        <slot name="footer" />
      </footer>
    </div>
  </dialog>
</template>
