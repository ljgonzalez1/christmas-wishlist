<script setup lang="ts">
import { useGiftEditorDialog } from '~/composables/gift-dialogs'
import { useI18n } from '~/composables/i18n'
import { findImageFile } from '~/utils/image/image-preparation'

/** Drop an image anywhere on the page (or paste it) to request a gift with that photo. */
const { openGiftCreation } = useGiftEditorDialog()
const { translate } = useI18n()
const isDragging = ref(false)
let dragDepth = 0

function carriesFiles(event: DragEvent): boolean {
  return Array.from(event.dataTransfer?.types ?? []).includes('Files')
}

function isModalOpen(): boolean {
  return document.querySelector('dialog[open]') !== null
}

function trackDragEnter(event: DragEvent): void {
  if (!carriesFiles(event) || isModalOpen()) return
  dragDepth++
  isDragging.value = true
}

function allowDrop(event: DragEvent): void {
  if (isDragging.value) event.preventDefault()
}

function trackDragLeave(): void {
  dragDepth = Math.max(0, dragDepth - 1)
  if (!dragDepth) isDragging.value = false
}

function acceptDrop(event: DragEvent): void {
  if (!isDragging.value) return
  event.preventDefault()
  dragDepth = 0
  isDragging.value = false
  const file = findImageFile(event.dataTransfer?.files)
  if (file) openGiftCreation(file)
}

function acceptPaste(event: ClipboardEvent): void {
  const target = event.target as HTMLElement | null
  if (isModalOpen() || target?.closest('input, textarea, [contenteditable]')) return
  const file = findImageFile(event.clipboardData?.items)
  if (!file) return
  event.preventDefault()
  openGiftCreation(file)
}

const LISTENERS = [
  ['dragenter', trackDragEnter], ['dragover', allowDrop], ['dragleave', trackDragLeave], ['drop', acceptDrop], ['paste', acceptPaste],
] as const

onMounted(() => {
  for (const [eventName, listener] of LISTENERS) window.addEventListener(eventName, listener as EventListener)
})
onBeforeUnmount(() => {
  for (const [eventName, listener] of LISTENERS) window.removeEventListener(eventName, listener as EventListener)
})
</script>

<template>
  <div
    v-if="isDragging"
    class="ln-veil fixed inset-0 z-[55] grid place-items-center p-6"
    aria-hidden="true"
  >
    <div class="glass-strong grid max-w-md place-items-center gap-3 border-2 border-dashed border-gold-400 px-8 py-10 text-center">
      <LottiePlayer
        name="gift"
        class="size-20"
      />
      <p class="title-display text-fluid-h2">
        {{ translate('image.dropOverlay') }}
      </p>
    </div>
  </div>
</template>
