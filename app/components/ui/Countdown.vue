<script setup lang="ts">
import { computeEventCountdown } from '#shared/i18n/countdown'
import { useNow } from '~/composables/clock'
import { useI18n } from '~/composables/i18n'

/**
 * Countdown to the event (MM-DD), from the shared "now" and time zone: the server and the browser compute the same
 * thing while hydrating.
 */
const props = withDefaults(defineProps<{ monthDay?: string }>(), { monthDay: '12-24' })
const { translate, formatDayMonth, timeZone } = useI18n()
const now = useNow()
const countdown = computed(() => computeEventCountdown(props.monthDay, now.value || 0, timeZone.value))
const dateText = computed(() => formatDayMonth(countdown.value.day, countdown.value.month))
const label = computed(() => {
  const days = countdown.value.days
  if (days === 0) return translate('countdown.today')
  return days === 1 ? translate('countdown.tomorrow') : translate('countdown.days', { count: days })
})
</script>

<template>
  <div
    role="timer"
    :aria-label="translate('countdown.aria', { label, date: dateText })"
    class="text-center"
  >
    <p class="title-display text-fluid-hero leading-none text-primary">
      {{ label }}
    </p>
    <p
      v-if="countdown.days > 1"
      class="mt-1 font-semibold text-muted"
    >
      {{ translate('countdown.until', { date: dateText }) }}
    </p>
  </div>
</template>
