<script setup lang="ts">
import { DEFAULT_AVATAR_FILES } from '#shared/constants/default-images'
import { listAvatarTierUrls } from '#shared/media/photo-tiers'
import { isSafeImageSource } from '#shared/text/url'
import { useAssetUrl } from '~/composables/asset-urls'
import { useI18n } from '~/composables/i18n'
import { useImageFallback } from '~/composables/image-fallback'

/**
 * Profile photo, or the default avatar when there is none or it cannot be loaded. Loaded in three steps (16.4): the
 * 16 px copy at once (softened while it is the only one), then the 64 px one, then the photo itself (256 px). 16.10.2:
 * each one fades in over the previous one, which goes only once it is covered (PhotoLayers): no blinking.
 */
type AvatarSize = 'sm' | 'md' | 'lg' | 'xl'

const props = withDefaults(defineProps<{ name: string, url?: string | null, size?: AvatarSize }>(), { url: null, size: 'md' })
const { translate } = useI18n()
const SIZE_CLASSES: Record<AvatarSize, string> = { sm: 'size-8', md: 'size-11', lg: 'size-16', xl: 'size-24' }
const hasFailed = ref(false)
const tiers = computed(() => (props.url && isSafeImageSource(props.url) ? listAvatarTierUrls(props.url) : []))
const isPlaceholder = computed(() => !tiers.value.length || hasFailed.value)
const fallback = useImageFallback(() => null, DEFAULT_AVATAR_FILES.map(useAssetUrl()))
const label = computed(() => (isPlaceholder.value ? translate('avatar.placeholderOf', { name: props.name }) : translate('avatar.photoOf', { name: props.name })))
const FRAME_CLASS = 'shrink-0 rounded-full bg-surface-soft ring-2 ring-white/70 dark:ring-white/15'

watch(() => props.url, () => {
  hasFailed.value = false
})
</script>

<template>
  <PhotoLayers
    v-if="!isPlaceholder"
    :tiers="tiers"
    :label="label"
    soften-first
    :class="[SIZE_CLASSES[size], FRAME_CLASS]"
    @failed="hasFailed = true"
  />
  <span
    v-else
    class="ln-photo relative block overflow-hidden"
    :class="[SIZE_CLASSES[size], FRAME_CLASS]"
    role="img"
    :aria-label="label"
  >
    <img
      :src="fallback.source.value"
      alt=""
      class="absolute inset-0 size-full object-cover"
      loading="lazy"
      decoding="async"
      @error="fallback.markFailed"
    >
  </span>
</template>
