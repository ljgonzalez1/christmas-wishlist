<script setup lang="ts">
import { faChevronLeft, faChevronRight, faExpand } from '@fortawesome/free-solid-svg-icons'
import type { Gift, GiftPhotoRef } from '#shared/contracts/gift'
import { DETAIL_PHOTO_TIER } from '#shared/media/photo-tiers'
import { useI18n } from '~/composables/i18n'

/**
 * A gift's photos in its details: the one chosen, whole, with arrows (keyboard ← → and a swipe too) and a button to
 * zoom; below it the small copies of every photo, only when there are several, the main one first. 16.6: they wrap
 * in rows under the photo on every screen (up to 7 always fit), instead of a narrow side column that squeezed them. Each small copy shows its photo; 16.10.2: every photo sharpens from 64 px without blinking (the one chosen up to
 * 1024 px) and is kept on the device.
 */
const props = defineProps<{ gift: Gift }>()
const { translate, describeGiftName } = useI18n()
const index = ref(0)
const isZoomOpen = ref(false)
const SWIPE_DISTANCE = 40
let swipeStart: number | null = null

const photos = computed<GiftPhotoRef[]>(() => {
  if (props.gift.photos.length) return props.gift.photos
  return props.gift.photoUrl ? [{ id: 'main', url: props.gift.photoUrl }] : []
})
const hasMany = computed(() => photos.value.length > 1)
const current = computed(() => photos.value[Math.min(index.value, photos.value.length - 1)] ?? null)
const name = computed(() => describeGiftName(props.gift))

watch(() => props.gift.id, () => {
  index.value = 0
})

function showPhoto(next: number): void {
  const count = photos.value.length
  if (count) index.value = (next + count) % count
}

function startSwipe(event: PointerEvent): void {
  swipeStart = event.pointerType === 'mouse' ? null : event.clientX
}

function endSwipe(event: PointerEvent): void {
  if (swipeStart === null || !hasMany.value) return
  const distance = event.clientX - swipeStart
  swipeStart = null
  if (Math.abs(distance) >= SWIPE_DISTANCE) showPhoto(index.value + (distance < 0 ? 1 : -1))
}
</script>

<template>
  <div
    class="grid gap-2"
    role="group"
    :aria-label="translate('giftDetail.photos')"
    @keydown.left.prevent="showPhoto(index - 1)"
    @keydown.right.prevent="showPhoto(index + 1)"
  >
    <div
      v-if="hasMany"
      class="order-2 grid grid-cols-7 gap-1.5"
    >
      <button
        v-for="(photo, position) in photos"
        :key="photo.id"
        type="button"
        class="aspect-square w-full overflow-hidden rounded-xl border-2 bg-surface-soft transition"
        :class="position === index ? 'border-fg' : 'border-transparent opacity-75 hover:opacity-100'"
        :aria-label="translate('giftDetail.showPhoto', { index: position + 1 })"
        :aria-current="position === index ? 'true' : undefined"
        @click="index = position"
      >
        <GiftPhoto
          :url="photo.url"
          :name="name"
          decorative
          class="size-full"
        />
      </button>
    </div>
    <div
      class="relative order-1"
      @pointerdown="startSwipe"
      @pointerup="endSwipe"
    >
      <button
        type="button"
        class="block w-full overflow-hidden rounded-2xl bg-surface-soft"
        :disabled="!current"
        :aria-label="translate('giftDetail.zoom')"
        @click="isZoomOpen = true"
      >
        <!-- The list's 256 px copy at once, then 512, then 1024 (each kept on the device) -->
        <GiftPhoto
          :key="current?.id ?? 'none'"
          :url="current?.url ?? null"
          :is-fixed-picture="gift.kind !== 'item'"
          :name="name"
          :up-to="DETAIL_PHOTO_TIER"
          :fit="hasMany ? 'contain' : 'cover'"
          class="aspect-square w-full"
        />
      </button>
      <PriorityStars
        :priority="gift.priority"
        class="absolute left-3 top-3"
      />
      <button
        v-if="current"
        type="button"
        class="btn btn-ghost absolute right-3 top-3 size-11 rounded-full bg-surface/90 p-0 shadow"
        :aria-label="translate('giftDetail.zoom')"
        @click="isZoomOpen = true"
      >
        <FaIcon :icon="faExpand" />
      </button>
      <template v-if="hasMany">
        <button
          type="button"
          class="btn btn-ghost absolute left-3 top-1/2 size-11 -translate-y-1/2 rounded-full bg-surface/90 p-0 shadow"
          :aria-label="translate('giftDetail.previousPhoto')"
          @click="showPhoto(index - 1)"
        >
          <FaIcon :icon="faChevronLeft" />
        </button>
        <button
          type="button"
          class="btn btn-ghost absolute right-3 top-1/2 size-11 -translate-y-1/2 rounded-full bg-surface/90 p-0 shadow"
          :aria-label="translate('giftDetail.nextPhoto')"
          @click="showPhoto(index + 1)"
        >
          <FaIcon :icon="faChevronRight" />
        </button>
        <p
          class="chip absolute bottom-3 left-1/2 -translate-x-1/2 bg-surface/90 text-xs"
          aria-live="polite"
        >
          {{ translate('giftDetail.photoCount', { index: index + 1, count: photos.length }) }}
        </p>
      </template>
    </div>
    <ImageLightbox
      :open="isZoomOpen"
      :src="current?.url ?? null"
      :alt="translate('gift.photoOf', { name })"
      @close="isZoomOpen = false"
    />
  </div>
</template>
