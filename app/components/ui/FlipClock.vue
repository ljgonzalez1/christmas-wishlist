<script setup lang="ts">
import { TUNING } from '#shared/config/tuning'
import { computeChristmasCountdown } from '#shared/i18n/countdown'
import { formatDateTimeLong } from '#shared/i18n/date-format'
import { useNow } from '~/composables/clock'
import { useI18n } from '~/composables/i18n'
import { useMotion } from '~/composables/motion'
import { useSiteSettings } from '~/composables/site-settings'

/**
 * Flip-clock countdown to 00:00 of 25 December in the site's time zone. At zero it stays at zero for 24 hours while
 * streamers, stars and snowflakes fall; then it counts towards next year. The first render uses the shared "now"
 * fixed by the server, so server rendering and hydration show the same digits; after mounting it ticks every second.
 */
const TICK_MS = TUNING.appComponentsUiFlipClock.TICK_MS
const { translate, locale } = useI18n()
const settings = useSiteSettings()
const now = useNow()
const { isFullMotion } = useMotion()
const currentTime = ref(now.value || 0)
const siteTimeZone = computed(() => settings.value.timeZone)
const countdown = computed(() => computeChristmasCountdown(currentTime.value, siteTimeZone.value))
const units = computed(() => [
  { key: 'days', value: countdown.value.days, digits: Math.max(2, String(countdown.value.days).length), label: translate('flip.days') },
  { key: 'hours', value: countdown.value.hours, digits: 2, label: translate('flip.hours') },
  { key: 'minutes', value: countdown.value.minutes, digits: 2, label: translate('flip.minutes') },
  { key: 'seconds', value: countdown.value.seconds, digits: 2, label: translate('flip.seconds') },
])
/** Screen readers get a calm summary that changes once a minute, not every second */
const summary = computed(() => (countdown.value.isCelebrating
  ? translate('flip.merry')
  : translate('flip.aria', { days: countdown.value.days, hours: countdown.value.hours, minutes: countdown.value.minutes })))
/** In the site's zone: "25 December, 00:00" is the moment everybody counts down to */
const targetText = computed(() => formatDateTimeLong(countdown.value.targetMs, locale.value, siteTimeZone.value))
let tickTimer: ReturnType<typeof setInterval> | undefined
let alignTimer: ReturnType<typeof setTimeout> | undefined

function updateTime(): void {
  currentTime.value = Date.now()
}

onMounted(() => {
  updateTime()
  // Ticks right after each full second, so every unit changes together
  alignTimer = setTimeout(() => {
    updateTime()
    tickTimer = setInterval(updateTime, TICK_MS)
  }, TICK_MS - (Date.now() % TICK_MS) + 5)
})
onBeforeUnmount(() => {
  clearTimeout(alignTimer)
  clearInterval(tickTimer)
})
</script>

<template>
  <section
    class="flip-clock relative grid justify-items-center gap-4"
    :aria-label="translate('flip.title')"
  >
    <ClientOnly>
      <CelebrationRain v-if="countdown.isCelebrating" />
    </ClientOnly>
    <h2 class="title-display text-fluid-h2 text-center">
      {{ countdown.isCelebrating ? translate('flip.merry') : translate('flip.title') }}
    </h2>
    <div
      role="timer"
      aria-live="off"
      :aria-label="summary"
      class="flex max-w-full flex-nowrap items-start justify-center gap-[clamp(0.35rem,1.6vw,1.4rem)]"
    >
      <FlipUnit
        v-for="unit in units"
        :key="unit.key"
        :value="unit.value"
        :digits="unit.digits"
        :label="unit.label"
        :animate="isFullMotion"
      />
    </div>
    <p class="text-center text-sm font-semibold text-muted">
      {{ countdown.isCelebrating ? translate('flip.celebrating') : translate('flip.until', { date: targetText }) }}
    </p>
  </section>
</template>
