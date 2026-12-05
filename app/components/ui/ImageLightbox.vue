<script setup lang="ts">
import { TUNING } from '#shared/config/tuning'
import { FIRST_PHOTO_TIER, listPhotoTierUrls, splitPhotoAddress } from '#shared/media/photo-tiers'
import { useI18n } from '~/composables/i18n'
import { usePanZoom } from '~/composables/pan-zoom'

/**
 * A photo at full size in a modal: pinch or Ctrl/⌘ + wheel to zoom, drag to move, wheel / Shift + wheel to pan,
 * double tap to zoom in or out, and buttons for people who prefer them. 16.10.2: it climbs 64, 128, 256, 512, 1024 px
 * and the whole photo (4096), each size fading in over the previous one (PhotoLayers). 16.11.0: always from 64 px,
 * never the large size first (sizes already on the device go by quickly).
 */
const props = defineProps<{ open: boolean, src: string | null, alt: string }>()
const emit = defineEmits<{ close: [] }>()
const { translate } = useI18n()
const viewport = ref<HTMLElement | null>(null)
const { isZoomed, contentStyle, zoomBy, reset } = usePanZoom(viewport)
const tiers = computed(() => (props.open && props.src ? listPhotoTierUrls(props.src, FIRST_PHOTO_TIER, 'full') : []))
/** 16.11.2: the tiny preview the address carries, at once */
const preview = computed(() => (props.src ? splitPhotoAddress(props.src).preview : null))
const ZOOM_STEP = TUNING.appComponentsUiImageLightbox.ZOOM_STEP

watch(() => props.open, (isOpen) => {
  if (!isOpen) reset()
})
</script>

<template>
  <BaseModal
    :open="open"
    :title="translate('image.lightbox')"
    size="xl"
    @close="emit('close')"
  >
    <div
      v-if="src"
      ref="viewport"
      class="relative mx-auto h-[min(70dvh,calc(var(--app-viewport-height,100dvh)-10rem))] w-full touch-none select-none overflow-hidden rounded-xl bg-[var(--photo-backdrop)]"
      :class="isZoomed ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'"
      tabindex="0"
      role="img"
      :aria-label="alt"
    >
      <PhotoLayers
        :tiers="tiers"
        :preview="preview"
        image-class="object-contain"
        loading="eager"
        show-climbing
        class="size-full"
        :style="contentStyle"
      />
    </div>
    <template #footer>
      <p class="mr-auto text-xs text-muted max-sm:hidden">
        {{ translate('image.zoomHint') }}
      </p>
      <button
        type="button"
        class="btn btn-ghost btn-icon"
        :aria-label="translate('image.zoomOut')"
        @click="zoomBy(1 / ZOOM_STEP)"
      >
        −
      </button>
      <button
        type="button"
        class="btn btn-ghost btn-icon"
        :aria-label="translate('image.zoomIn')"
        @click="zoomBy(ZOOM_STEP)"
      >
        +
      </button>
      <button
        type="button"
        class="btn btn-ghost btn-sm"
        :disabled="!isZoomed"
        @click="reset"
      >
        {{ translate('image.zoomReset') }}
      </button>
    </template>
  </BaseModal>
</template>
