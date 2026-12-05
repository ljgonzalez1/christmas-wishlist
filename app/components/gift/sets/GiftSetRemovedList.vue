<script setup lang="ts">
import type { Gift } from '#shared/contracts/gift'
import { useI18n } from '~/composables/i18n'

/**
 * The elements taken out of a combined gift in the editor (16.10.3): deleted when saved, or put back before.
 * 16.11.1: with their photo, name and when they were created.
 */
defineProps<{ giftIds: string[], elements: ReadonlyMap<string, Gift>, isBusy: boolean }>()
const emit = defineEmits<{ putBack: [giftId: string] }>()
const { translate } = useI18n()
</script>

<template>
  <section
    v-if="giftIds.length"
    class="glass-soft grid gap-1.5 border-bad/40 p-2.5"
    aria-live="polite"
  >
    <h3 class="text-sm font-bold text-bad">
      {{ translate('sets.removedTitle', { count: giftIds.length }) }}
    </h3>
    <ul class="grid gap-1">
      <li
        v-for="giftId in giftIds"
        :key="giftId"
        class="flex flex-wrap items-center justify-between gap-2 text-sm"
      >
        <GiftSetElementTag
          :gift="elements.get(giftId)"
          is-removed
        />
        <button
          type="button"
          class="btn btn-ghost btn-sm"
          :disabled="isBusy"
          @click="emit('putBack', giftId)"
        >
          {{ translate('sets.putBack') }}
        </button>
      </li>
    </ul>
  </section>
</template>
