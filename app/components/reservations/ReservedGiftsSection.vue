<script setup lang="ts">
import type { Gift } from '#shared/contracts/gift'
import { PAGE_PATHS } from '#shared/constants/routes'
import type { ReservationStatus } from '#shared/constants/statuses'
import { useI18n } from '~/composables/i18n'
import { groupReservedEntries } from '~/utils/reserved-entries'

/**
 * The gifts the member gives, each with its share and stage; a photo opens in the lightbox. The elements of a combined
 * gift (16.9.0) stay together in one group, where they appear first.
 */
const props = defineProps<{ gifts: Gift[], computeViewerShare: (gift: Gift) => number, countPeople: (gift: Gift) => number }>()
const entries = computed(() => groupReservedEntries(props.gifts))
const emit = defineEmits<{ changeStatus: [gift: Gift, status: ReservationStatus] }>()
const { translate, describeGiftName } = useI18n()
const lightbox = reactive({ isOpen: false, source: null as string | null, alt: '' })

function openLightbox(gift: Gift): void {
  if (!gift.photoUrl) return
  Object.assign(lightbox, { isOpen: true, source: gift.photoUrl, alt: describeGiftName(gift) })
}
</script>

<template>
  <section
    class="card grid gap-3 sm:gap-4"
    :aria-label="translate('reservations.requestedTitle')"
  >
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="section-title">
        {{ translate('reservations.requestedTitle') }}
      </h2>
      <NuxtLink
        :to="PAGE_PATHS.explore"
        class="btn btn-primary btn-sm"
      >
        {{ translate('reservations.select') }}
      </NuxtLink>
    </div>
    <ul
      v-if="gifts.length"
      class="grid gap-2 sm:gap-3"
    >
      <template
        v-for="entry in entries"
        :key="entry.key"
      >
        <ReservedSetCard
          v-if="entry.group"
          :group="entry.group!"
          :gifts="entry.gifts"
          :compute-viewer-share="computeViewerShare"
          :count-people="countPeople"
          @zoom="openLightbox"
          @change-status="(gift, status) => emit('changeStatus', gift, status)"
        />
        <ReservedGiftRow
          v-else
          :gift="entry.gifts[0]!"
          :viewer-share="computeViewerShare(entry.gifts[0]!)"
          :people-count="countPeople(entry.gifts[0]!)"
          @zoom="openLightbox(entry.gifts[0]!)"
          @change-status="status => emit('changeStatus', entry.gifts[0]!, status)"
        />
      </template>
    </ul>
    <EmptyState
      v-else
      :text="translate('reservations.empty')"
    />
    <ImageLightbox
      :open="lightbox.isOpen"
      :src="lightbox.source"
      :alt="lightbox.alt"
      @close="lightbox.isOpen = false"
    />
  </section>
</template>
