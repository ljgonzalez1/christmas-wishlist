<script setup lang="ts">
import type { GiftField } from '#shared/domain/gift-fields'
import { useI18n } from '~/composables/i18n'

/**
 * Once per gift (16.9.0): the recommended fields it would keep empty, all in one list, and why they help (whoever
 * gives finds the right product sooner). Keep it so (saved and recorded) or go back and complete them. A photo is
 * the main one.
 */
defineProps<{ fields: GiftField[] | null }>()
const emit = defineEmits<{ answer: [keep: boolean] }>()
const { translate } = useI18n()

function describeField(field: GiftField): string {
  return field === 'photo' ? translate('giftForm.recommendedPhoto') : translate(`admin.settings.giftField.${field}`)
}
</script>

<template>
  <BaseModal
    :open="!!fields"
    :title="translate('giftForm.recommendedTitle')"
    @close="emit('answer', false)"
  >
    <div class="grid gap-3">
      <p>{{ translate('giftForm.recommendedIntro', { count: fields?.length ?? 0 }) }}</p>
      <ul class="grid gap-1.5">
        <li
          v-for="field in fields ?? []"
          :key="field"
          class="flex items-center gap-2 font-semibold"
        >
          <span
            class="text-gold-500"
            aria-hidden="true"
          >★</span>{{ describeField(field) }}
        </li>
      </ul>
      <p class="hint">
        {{ translate('giftForm.recommendedOnce') }}
      </p>
    </div>
    <template #footer>
      <button
        type="button"
        class="btn btn-ghost"
        @click="emit('answer', true)"
      >
        {{ translate('giftForm.recommendedKeep') }}
      </button>
      <button
        type="button"
        class="btn btn-primary"
        @click="emit('answer', false)"
      >
        {{ translate('giftForm.recommendedBack') }}
      </button>
    </template>
  </BaseModal>
</template>
