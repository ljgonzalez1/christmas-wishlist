<script setup lang="ts">
import { useI18n } from '~/composables/i18n'

/**
 * Before a gift is requested: asking for it does not guarantee getting it. 16.9.0: a banner nobody can miss — a
 * warning icon, a title, what the list really is (an orientation) and the box to tick.
 */
const isAcknowledged = defineModel<boolean>({ required: true })
defineProps<{ error: string | undefined }>()
const { translate } = useI18n()
const fieldIds = { check: useId(), hint: useId(), error: useId() }
</script>

<template>
  <div
    class="grid gap-2 rounded-2xl border-2 border-gold-500 bg-gold-300/25 p-3 shadow-md md:col-span-2 sm:p-4 dark:border-gold-500 dark:bg-gold-600/15"
    role="note"
  >
    <p class="flex items-center gap-2 text-lg font-extrabold">
      <span
        class="grid size-9 shrink-0 place-items-center rounded-full bg-gold-400 text-xl text-night"
        aria-hidden="true"
      >!</span>{{ translate('giftForm.noGuaranteeTitle') }}
    </p>
    <p class="font-semibold">
      {{ translate('giftForm.noGuaranteeBody') }}
    </p>
    <label
      :for="fieldIds.check"
      class="flex items-start gap-3 rounded-xl bg-surface/80 p-2.5 font-bold"
    >
      <input
        :id="fieldIds.check"
        v-model="isAcknowledged"
        type="checkbox"
        required
        aria-required="true"
        :aria-invalid="!!error"
        :aria-describedby="error ? `${fieldIds.hint} ${fieldIds.error}` : fieldIds.hint"
        class="mt-0.5 size-5 shrink-0 accent-berry-600"
      >
      {{ translate('giftForm.noGuarantee') }}
    </label>
    <p
      :id="fieldIds.hint"
      class="hint mt-1 ps-8"
    >
      {{ translate('giftForm.noGuaranteeHint') }}
    </p>
    <FieldError
      :id="fieldIds.error"
      :message="error"
    />
  </div>
</template>
