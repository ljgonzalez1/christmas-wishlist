<script setup lang="ts">
import { faGifts } from '@fortawesome/free-solid-svg-icons'
import { useI18n } from '~/composables/i18n'

/**
 * The marker of a combined gift in its large view (16.9.0): what it is (several things given together), what the
 * giver does (choose in each part, everything else is included), what the viewer's situation is and what it costs.
 */
defineProps<{ lead: string, priceLine: string | null }>()
const { translate } = useI18n()
</script>

<template>
  <section
    class="grid gap-1.5 rounded-2xl border-2 border-gold-400 bg-gold-300/15 p-3 dark:border-gold-600 dark:bg-gold-600/10"
    :aria-label="translate('sets.marker')"
  >
    <p class="flex items-center gap-2 text-lg font-extrabold">
      <FaIcon
        :icon="faGifts"
        class="text-gold-500"
      />{{ translate('sets.marker') }}
    </p>
    <p class="text-sm">
      {{ translate('sets.markerExplain') }}
    </p>
    <p class="font-semibold">
      {{ lead }}
    </p>
    <p
      v-if="priceLine"
      class="font-semibold"
    >
      {{ priceLine }}
    </p>
  </section>
</template>
