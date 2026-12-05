<script setup lang="ts">
import { BACKUP_FREQUENCIES, type BackupSchedule } from '#shared/domain/backup-schedule'
import { useI18n } from '~/composables/i18n'

/**
 * Automatic backups (16.7.0): off by default; daily, weekly or monthly at a time of the site's time zone (04:20 by
 * default). Manual backups are always possible, whatever is chosen here.
 */
const props = defineProps<{ schedule: BackupSchedule, nextAutomatic: string | null, timeZone: string, isBusy: boolean }>()
const emit = defineEmits<{ save: [schedule: BackupSchedule] }>()
const { translate, locale } = useI18n()
const draft = reactive<BackupSchedule>({ ...props.schedule })
watch(() => props.schedule, schedule => Object.assign(draft, schedule))
const ids = { frequency: useId(), time: useId(), weekday: useId(), monthDay: useId() }
const isChanged = computed(() => JSON.stringify(draft) !== JSON.stringify(props.schedule))
/** Sunday (0) … Saturday (6), in the page's language */
const weekdays = computed(() => Array.from({ length: 7 }, (_unused, day) => ({
  day, label: new Date(Date.UTC(2023, 0, 1 + day)).toLocaleDateString(locale.value, { weekday: 'long', timeZone: 'UTC' }),
})))
</script>

<template>
  <section class="card grid gap-2 sm:gap-3">
    <h2 class="section-title">
      {{ translate('backups.schedule.title') }}
    </h2>
    <SettingSwitch
      v-model="draft.enabled"
      :label="translate('backups.schedule.enabled')"
      :hint="translate('backups.schedule.timeZone', { zone: timeZone })"
    />
    <div
      class="grid gap-2 sm:grid-cols-3"
      :class="draft.enabled ? '' : 'opacity-60'"
    >
      <div>
        <label
          :for="ids.frequency"
          class="label"
        >{{ translate('backups.schedule.frequency') }}<RequiredMark :is-required="true" /></label>
        <select
          :id="ids.frequency"
          v-model="draft.frequency"
          class="input"
          :disabled="!draft.enabled"
        >
          <option
            v-for="frequency in BACKUP_FREQUENCIES"
            :key="frequency"
            :value="frequency"
          >
            {{ translate(`backups.schedule.${frequency}`) }}
          </option>
        </select>
      </div>
      <div>
        <label
          :for="ids.time"
          class="label"
        >{{ translate('backups.schedule.time') }}<RequiredMark :is-required="true" /></label>
        <input
          :id="ids.time"
          v-model="draft.time"
          type="time"
          step="60"
          class="input"
          required
          :disabled="!draft.enabled"
        >
      </div>
      <div v-if="draft.frequency === 'weekly'">
        <label
          :for="ids.weekday"
          class="label"
        >{{ translate('backups.schedule.weekday') }}<RequiredMark :is-required="true" /></label>
        <select
          :id="ids.weekday"
          v-model.number="draft.weekday"
          class="input"
          :disabled="!draft.enabled"
        >
          <option
            v-for="weekday in weekdays"
            :key="weekday.day"
            :value="weekday.day"
          >
            {{ weekday.label }}
          </option>
        </select>
      </div>
      <div v-else-if="draft.frequency === 'monthly'">
        <label
          :for="ids.monthDay"
          class="label"
        >{{ translate('backups.schedule.monthDay') }}<RequiredMark :is-required="true" /></label>
        <input
          :id="ids.monthDay"
          v-model.number="draft.monthDay"
          type="number"
          min="1"
          max="31"
          class="input"
          :disabled="!draft.enabled"
        >
        <p class="hint">
          {{ translate('backups.schedule.monthDayHint') }}
        </p>
      </div>
    </div>
    <p class="text-sm text-muted">
      {{ schedule.enabled && nextAutomatic ? translate('backups.schedule.next', { date: nextAutomatic }) : translate('backups.schedule.off') }}
    </p>
    <div>
      <button
        type="button"
        class="btn btn-primary btn-sm"
        :disabled="isBusy || !isChanged || !/^\d{2}:\d{2}$/.test(draft.time)"
        @click="emit('save', { ...draft })"
      >
        {{ translate('backups.schedule.save') }}
      </button>
    </div>
  </section>
</template>
