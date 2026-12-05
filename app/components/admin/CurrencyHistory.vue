<script setup lang="ts">
import type { CurrencyChangeRecord } from '#shared/contracts/admin'
import { useI18n } from '~/composables/i18n'

/** Earlier currency changes with their rate and how many amounts were converted. */
defineProps<{ changes: CurrencyChangeRecord[] }>()
const { translate, formatShortDateTime } = useI18n()
</script>

<template>
  <section class="card grid gap-2 sm:gap-3">
    <h2 class="section-title">
      {{ translate('admin.currency.history') }}
    </h2>
    <ul class="grid gap-1.5 sm:gap-2">
      <li
        v-for="change in changes"
        :key="change.id"
        class="glass-soft flex flex-wrap gap-x-3 gap-y-1 px-3 py-2 text-sm"
      >
        <span class="text-muted">{{ formatShortDateTime(change.createdAt) }}</span>
        <span class="font-bold">{{ change.from }} → {{ change.to }}</span>
        <span>1 {{ change.from }} = {{ change.rate }} {{ change.to }}</span>
        <span
          v-if="change.source"
          class="text-muted"
        >{{ change.source }}</span>
        <span class="text-muted">· {{ change.converted }}</span>
      </li>
    </ul>
  </section>
</template>
