<script setup lang="ts">
import { GIFT_PRIORITY_VALUES } from '#shared/validation/gift'
import { useI18n } from '~/composables/i18n'

/**
 * How much the person wants the gift (1 to 3 stars). 16.14.1: `compact` puts the three in one row (the stars and a
 * short word each), for the bigger screens of a request of several gifts.
 */
const priority = defineModel<number>({ required: true })
withDefaults(defineProps<{ compact?: boolean }>(), { compact: false })
const { translate } = useI18n()
const groupName = useId()
</script>

<template>
  <fieldset>
    <legend class="label">
      {{ translate('priority.question') }}
    </legend>
    <div
      class="grid gap-2"
      :class="compact ? 'grid-cols-3' : 'sm:grid-cols-3'"
    >
      <label
        v-for="level in GIFT_PRIORITY_VALUES"
        :key="level"
        class="glass-soft flex cursor-pointer font-semibold has-[:checked]:border-gold-400 has-[:checked]:bg-gold-400/15"
        :class="compact
          ? 'min-w-0 flex-col items-center justify-center gap-0.5 px-1.5 py-2 text-center has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-gold-400'
          : 'items-center gap-2 px-3 py-2.5'"
      >
        <input
          v-model="priority"
          type="radio"
          :name="groupName"
          :value="level"
          :class="compact ? 'sr-only' : 'accent-berry-600'"
        >
        <template v-if="compact">
          <span
            class="leading-none"
            aria-hidden="true"
          >{{ '⭐'.repeat(level) }}</span>
          <span class="max-w-full text-xs leading-tight">{{ translate(`priority.short${level}`) }}</span>
        </template>
        <span
          v-else
          class="min-w-0"
        >{{ translate(`priority.p${level}`) }}</span>
      </label>
    </div>
  </fieldset>
</template>
