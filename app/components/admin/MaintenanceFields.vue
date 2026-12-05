<script setup lang="ts">
import type { SiteSettingsValues } from '~/composables/site-settings-form'
import { useI18n } from '~/composables/i18n'
import { buildLocalInputIn, convertToInstant, convertToLocalInput } from '~/utils/local-datetime'
import { MAINTENANCE_MAX_MINUTES, MAINTENANCE_STEP_MINUTES } from '#shared/domain/maintenance-timer'

/**
 * Maintenance mode (only the admin can sign in and use the site) and the message people see meanwhile. It may end by
 * itself (16.4.1): at the chosen time the site opens again, as if the admin had turned it off. Empty = until turned off.
 * 16.7.0: a slider in steps of 10 minutes, up to 2 days (its left end: no automatic end), next to the exact time.
 */
const props = defineProps<{ values: SiteSettingsValues }>()
const { translate, formatShortDateTime } = useI18n()
const form = toRef(props, 'values')
const messageFieldId = useId()
const untilFieldId = useId()
const untilHintId = useId()
const sliderId = useId()
const untilInstant = computed(() => convertToInstant(form.value.maintenanceUntil))
/** "Now" in the browser (the field's earliest time and the slider's origin), refreshed every minute */
const now = ref<number | null>(null)
let clockTimer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  now.value = Date.now()
  clockTimer = setInterval(() => (now.value = Date.now()), 60_000)
})
onBeforeUnmount(() => clearInterval(clockTimer))
const earliest = computed(() => (now.value === null ? '' : convertToLocalInput(new Date(now.value).toISOString())))
const latest = computed(() => (now.value === null ? '' : convertToLocalInput(new Date(now.value + MAINTENANCE_MAX_MINUTES * 60_000).toISOString())))

/** The slider: minutes from now to the end, in steps of 10 (0 = no automatic end) */
const sliderMinutes = computed({
  get: () => {
    if (!untilInstant.value || now.value === null) return 0
    const minutes = Math.round((new Date(untilInstant.value).getTime() - now.value) / 60_000 / MAINTENANCE_STEP_MINUTES) * MAINTENANCE_STEP_MINUTES
    return Math.min(MAINTENANCE_MAX_MINUTES, Math.max(MAINTENANCE_STEP_MINUTES, minutes))
  },
  set: (minutes: number) => {
    form.value.maintenanceUntil = minutes > 0 ? buildLocalInputIn(minutes) : ''
  },
})

function describeDuration(minutes: number): string {
  if (minutes <= 0) return translate('admin.settings.maintenanceNoEnd')
  if (minutes < 60) return translate('admin.settings.maintenanceInMinutes', { count: minutes })
  if (minutes % 60 === 0) return translate('admin.settings.maintenanceInHours', { count: minutes / 60 })
  return translate('admin.settings.maintenanceInHoursMinutes', { hours: Math.floor(minutes / 60), minutes: minutes % 60 })
}
</script>

<template>
  <div class="glass-soft grid gap-2.5 p-2.5 sm:gap-3 sm:p-3">
    <SettingSwitch
      v-model="form.maintenance"
      :label="translate('admin.settings.maintenance')"
      :hint="translate('admin.settings.maintenanceHint')"
    />
    <template v-if="form.maintenance">
      <div>
        <label
          :for="messageFieldId"
          class="label"
        >{{ translate('admin.settings.maintenanceMessage') }}<RequiredMark :is-required="false" /></label>
        <textarea
          :id="messageFieldId"
          v-model="form.maintenanceMessage"
          class="input"
          maxlength="300"
        />
      </div>
      <div>
        <label
          :for="untilFieldId"
          class="label"
        >{{ translate('admin.settings.maintenanceUntil') }}<RequiredMark :is-required="false" /></label>
        <div class="flex flex-wrap items-center gap-2">
          <input
            :id="untilFieldId"
            v-model="form.maintenanceUntil"
            type="datetime-local"
            class="input w-auto min-w-56 flex-1"
            :min="earliest || undefined"
            :max="latest || undefined"
            :aria-describedby="untilHintId"
          >
          <button
            v-if="form.maintenanceUntil"
            type="button"
            class="btn btn-ghost btn-sm"
            @click="form.maintenanceUntil = ''"
          >
            {{ translate('admin.settings.maintenanceNoEnd') }}
          </button>
        </div>
        <div class="mt-2 grid gap-1">
          <label
            :for="sliderId"
            class="flex items-center justify-between gap-2 text-sm font-bold"
          >
            <span>{{ translate('admin.settings.maintenanceSlider') }}</span>
            <span class="text-primary">{{ describeDuration(sliderMinutes) }}</span>
          </label>
          <input
            :id="sliderId"
            v-model.number="sliderMinutes"
            type="range"
            class="ln-range w-full"
            :style="{ '--fill': `${sliderMinutes / MAINTENANCE_MAX_MINUTES * 100}%` }"
            min="0"
            :max="MAINTENANCE_MAX_MINUTES"
            :step="MAINTENANCE_STEP_MINUTES"
            :aria-valuetext="describeDuration(sliderMinutes)"
          >
          <div class="flex justify-between text-xs opacity-70">
            <span>{{ translate('admin.settings.maintenanceNoEnd') }}</span>
            <span>{{ translate('admin.settings.maintenanceInHours', { count: MAINTENANCE_MAX_MINUTES / 60 }) }}</span>
          </div>
        </div>
        <p
          :id="untilHintId"
          class="hint"
        >
          {{ untilInstant
            ? translate('admin.settings.maintenanceUntilSet', { date: formatShortDateTime(untilInstant) })
            : translate('admin.settings.maintenanceUntilHint') }}
        </p>
      </div>
    </template>
  </div>
</template>
