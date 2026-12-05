<script setup lang="ts">
import { CONNECTIVITY_BOUNDS } from '#shared/domain/connectivity-settings'
import type { ConnectivityValues, SiteSettingsValues } from '~/composables/site-settings-form'
import { useI18n } from '~/composables/i18n'

/** How the site reacts to a failing network or server: offline checks, notices and the slow threshold (its group, 16.10.1, carries the title and the explanation). */
const props = defineProps<{ values: SiteSettingsValues, fieldErrors: Record<string, string> }>()
const { translate } = useI18n()
const form = toRef(props, 'values')
const MS_PER_SECOND = 1000
const FIELDS: { key: keyof ConnectivityValues, bounds: readonly [number, number] }[] = [
  { key: 'offlineRetries', bounds: CONNECTIVITY_BOUNDS.offlineRetries },
  { key: 'offlineRetrySeconds', bounds: CONNECTIVITY_BOUNDS.offlineRetrySeconds },
  { key: 'offlineMessageMinutes', bounds: CONNECTIVITY_BOUNDS.offlineMessageMinutes },
  { key: 'instabilitySeconds', bounds: CONNECTIVITY_BOUNDS.instabilitySeconds },
  { key: 'slowSeconds', bounds: [CONNECTIVITY_BOUNDS.slowMs[0] / MS_PER_SECOND, CONNECTIVITY_BOUNDS.slowMs[1] / MS_PER_SECOND] },
  { key: 'slowNoticeMinutes', bounds: CONNECTIVITY_BOUNDS.slowNoticeMinutes },
]
const baseId = useId()
const readError = (key: keyof ConnectivityValues): string | undefined => props.fieldErrors[`connectivity.${key === 'slowSeconds' ? 'slowMs' : key}`]
</script>

<template>
  <div class="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
    <div
      v-for="field in FIELDS"
      :key="field.key"
    >
      <label
        :for="`${baseId}-${field.key}`"
        class="label"
      >{{ translate(`admin.settings.connectivity.${field.key}`) }}<RequiredMark :is-required="true" /></label>
      <input
        :id="`${baseId}-${field.key}`"
        v-model.number="form.connectivity[field.key]"
        class="input"
        type="number"
        inputmode="numeric"
        required
        :min="field.bounds[0]"
        :max="field.bounds[1]"
        :aria-invalid="!!readError(field.key)"
      >
      <FieldError :message="readError(field.key)" />
    </div>
  </div>
</template>
