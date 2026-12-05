<script setup lang="ts">
import type { GiftField } from '#shared/domain/gift-fields'
import { useI18n } from '~/composables/i18n'

/**
 * 16.14.0: the recommended fields this screen leaves empty (16.9.0's reminder, inside the request): pointed out once,
 * with why they help; the main button then says "Seguir así" and goes on.
 */
defineProps<{ fields: GiftField[] }>()
const { translate } = useI18n()

function describeField(field: GiftField): string {
  return field === 'photo' ? translate('giftForm.recommendedPhoto') : translate(`admin.settings.giftField.${field}`)
}
</script>

<template>
  <div
    class="grid gap-1 rounded-2xl border-2 border-gold-500 bg-gold-300/20 p-3 md:col-span-2 dark:bg-gold-600/15"
    role="status"
  >
    <p class="font-bold">
      {{ translate('giftRequest.reminderTitle') }}
    </p>
    <ul class="flex flex-wrap gap-x-4 gap-y-1">
      <li
        v-for="field in fields"
        :key="field"
        class="flex items-center gap-1.5 font-semibold"
      >
        <span
          class="text-gold-500"
          aria-hidden="true"
        >★</span>{{ describeField(field) }}
      </li>
    </ul>
    <p class="hint">
      {{ translate('giftRequest.reminderHint') }}
    </p>
  </div>
</template>
