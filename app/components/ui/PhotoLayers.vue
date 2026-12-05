<script setup lang="ts">
import { TUNING } from '#shared/config/tuning'
import { usePhotoLayers, type PhotoLayer } from '~/composables/photo-layers'

/**
 * The sizes of one photo stacked in a box (16.10.2, composables/photo-layers): the larger size fades in over the
 * smaller one and the smaller one goes only once it is covered, so the photo never blinks while it sharpens. The box
 * takes its size from the classes it is given; each layer fills it (`imageClass`: how, e.g. object-cover).
 * `label`: what the photo shows (empty: decorative). `failed`: not one size could be loaded.
 * 16.11.2: `preview` (a data: URL, no download) is drawn at once, softened, under every size; and no size is ever
 * seen half-downloaded (painting from the top down): each one, the first too, appears only once it is complete.
 * 16.13.0: under everything, a backdrop in the theme's own color (85 %, much blur): a picture without background
 * (transparent PNG/WebP) shows it instead of whatever is behind; the preview fades away once a real size covers it
 * (it no longer shows through transparent parts); a spinner turns until the first size is there (`showClimbing`: a
 * small one in the corner while the larger sizes load, in the big views).
 */
const props = withDefaults(defineProps<{
  tiers: readonly string[]
  label?: string
  imageClass?: string
  /** The smallest size, softened while it is the only one (profile photos: 16 px) */
  softenFirst?: boolean
  loading?: 'lazy' | 'eager'
  preview?: string | null
  showClimbing?: boolean
}>(), { label: '', imageClass: 'object-cover', softenFirst: false, loading: 'lazy', preview: null, showClimbing: false })
const emit = defineEmits<{ failed: [] }>()
const root = ref<HTMLElement | null>(null)
const { layers, hasFailed, receiveLoad, receiveError } = usePhotoLayers(root, () => props.tiers)
const FADE_MS = TUNING.appComposablesPhotoLayers.FADE_MS

/** A real size is there: the preview goes (after that size's fade) and the spinner stops */
const isCovered = computed(() => layers.value.some(layer => layer.state === 'shown'))
const isClimbing = computed(() => isCovered.value && layers.value.some(layer => layer.state === 'loading'))

watch(hasFailed, (failed) => {
  if (failed) emit('failed')
})

/** 16.11.2: a layer is seen only once it is complete (never painting from the top down while it downloads). */
function isVisible(layer: PhotoLayer): boolean {
  return layer.state !== 'loading'
}

function isSoftened(layer: PhotoLayer): boolean {
  return props.softenFirst && layer.tier === 0 && props.tiers.length > 1 && layer.state !== 'fading'
}

function handleLoad(layer: PhotoLayer, event: Event): void {
  void receiveLoad(layer, event.target as HTMLImageElement)
}
</script>

<template>
  <span
    ref="root"
    class="ln-photo relative block overflow-hidden"
    :role="label ? 'img' : undefined"
    :aria-label="label || undefined"
    :aria-hidden="label ? undefined : 'true'"
  >
    <span
      class="ln-photo-backdrop"
      aria-hidden="true"
    />
    <img
      v-if="preview"
      :src="preview"
      data-preview
      alt=""
      draggable="false"
      class="absolute inset-0 size-full scale-110 blur-[6px] transition-opacity"
      :class="[imageClass, isCovered ? 'opacity-0' : 'opacity-100']"
      :style="{ transitionDuration: `${FADE_MS}ms`, transitionDelay: isCovered ? `${FADE_MS}ms` : '0ms' }"
    >
    <img
      v-for="layer in layers"
      :key="layer.url"
      :src="layer.url"
      alt=""
      draggable="false"
      :loading="loading"
      decoding="async"
      class="absolute inset-0 size-full transition-[opacity,filter] ease-out"
      :class="[imageClass, isVisible(layer) ? 'opacity-100' : 'opacity-0', isSoftened(layer) ? 'blur-[1.5px]' : '']"
      :style="{ transitionDuration: `${FADE_MS}ms` }"
      @load="handleLoad(layer, $event)"
      @error="receiveError(layer)"
    >
    <span
      v-if="!isCovered && !hasFailed"
      class="ln-photo-spinner"
      aria-hidden="true"
    />
    <span
      v-else-if="showClimbing && isClimbing"
      class="ln-photo-spinner is-corner"
      aria-hidden="true"
    />
  </span>
</template>
