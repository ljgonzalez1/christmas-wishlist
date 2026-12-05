<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import type { PhotoSlot } from '~/utils/gift-photo-plan'

/** The item's saved photos while the admin's rules keep them as they are (16.5): shown, not editable. */
defineProps<{ slots: readonly PhotoSlot[] }>()
const { translate } = useI18n()
</script>

<template>
  <div class="grid gap-1.5">
    <p class="label">
      {{ translate('giftForm.photos') }} 🔒
    </p>
    <ul class="grid grid-cols-4 gap-2 opacity-80 sm:grid-cols-6">
      <li
        v-for="(slot, position) in slots"
        :key="slot.key"
        class="aspect-square overflow-hidden rounded-xl border-2 bg-surface-soft"
        :class="position === 0 ? 'border-berry-600' : 'border-transparent'"
      >
        <GiftPhoto
          :url="slot.url"
          name=""
          decorative
          class="size-full"
        />
      </li>
    </ul>
    <p class="hint">
      {{ translate('giftForm.photosKept') }}
    </p>
  </div>
</template>
