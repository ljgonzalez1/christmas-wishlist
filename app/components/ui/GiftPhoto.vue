<script setup lang="ts">
import { DEFAULT_GIFT_FILES } from '#shared/constants/default-images'
import { FIRST_PHOTO_TIER, LIST_PHOTO_TIER, listPhotoTierUrls, splitPhotoAddress, type PhotoTier } from '#shared/media/photo-tiers'
import { isSafeImageSource } from '#shared/text/url'
import { useAssetUrl } from '~/composables/asset-urls'
import { useI18n } from '~/composables/i18n'
import { useImageFallback } from '~/composables/image-fallback'

/**
 * A gift's photo, or the default gift picture when there is none or not one of its sizes can be loaded. The fixed
 * pictures of money and gift cards are shown whole (never cropped), like the default one. 16.10.2: it climbs from the
 * 64 px copy up to `upTo` (256 in lists, 1024 in a gift's details) one layer over the other, without blinking
 * (PhotoLayers); 16.11.0: always from 64 px, also when the device already has a larger size. 16.11.2: under them,
 * at once, the tiny preview its address carries (no download: from the server's HTML, a saved copy or the network).
 */
const props = withDefaults(defineProps<{
  url: string | null | undefined
  name: string
  decorative?: boolean
  isFixedPicture?: boolean
  /** The largest size shown (lists: 256; a gift's details: 1024) */
  upTo?: PhotoTier
  /** contain: the whole photo, letterboxed (a gift's gallery); cover: filling the box (lists) */
  fit?: 'cover' | 'contain'
}>(), { decorative: false, isFixedPicture: false, upTo: LIST_PHOTO_TIER, fit: 'cover' })
const { translate } = useI18n()
const hasFailed = ref(false)
const tiers = computed(() => (props.url && isSafeImageSource(props.url) ? listPhotoTierUrls(props.url, FIRST_PHOTO_TIER, props.upTo) : []))
const preview = computed(() => (props.url && isSafeImageSource(props.url) ? splitPhotoAddress(props.url).preview : null))
const isPlaceholder = computed(() => !tiers.value.length || hasFailed.value)
const fallback = useImageFallback(() => null, DEFAULT_GIFT_FILES.map(useAssetUrl()))
const description = computed(() => {
  if (props.decorative) return ''
  return isPlaceholder.value ? translate('gift.placeholderOf', { name: props.name }) : translate('gift.photoOf', { name: props.name })
})
const fitClass = computed(() => {
  if (props.isFixedPicture) return 'object-contain p-[8%]'
  return props.fit === 'contain' ? 'object-contain' : 'object-cover'
})

watch(() => props.url, () => {
  hasFailed.value = false
})
</script>

<template>
  <PhotoLayers
    v-if="!isPlaceholder"
    :tiers="tiers"
    :preview="preview"
    :label="description"
    :image-class="fitClass"
    :show-climbing="props.upTo !== LIST_PHOTO_TIER"
    @failed="hasFailed = true"
  />
  <span
    v-else
    class="ln-photo relative block overflow-hidden"
    :role="description ? 'img' : undefined"
    :aria-label="description || undefined"
    :aria-hidden="description ? undefined : 'true'"
  >
    <img
      :src="fallback.source.value"
      alt=""
      class="absolute inset-0 size-full object-contain p-[8%]"
      loading="lazy"
      decoding="async"
      @error="fallback.markFailed"
    >
  </span>
</template>
