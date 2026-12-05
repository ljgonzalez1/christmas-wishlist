<script setup lang="ts">
import type { SystemAlertView } from '#shared/contracts/admin'
import type { ProblemKind } from '#shared/domain/problem-kinds'
import { useI18n } from '~/composables/i18n'

/** The log of problems the app could not solve by itself (also e-mailed to the admin): open ones first. Each one
 *  opens in a window with its detail and its lines in the log. */
defineProps<{ alerts: SystemAlertView[] }>()
const emit = defineEmits<{ dismiss: [fingerprint: string], open: [fingerprint: string] }>()
const { translate, formatShortDateTime } = useI18n()

function translateKind(kind: ProblemKind): string {
  return translate(`alerts.kinds.${kind}.title`)
}
</script>

<template>
  <section class="card grid gap-2 sm:gap-3">
    <h2 class="section-title">
      {{ translate('admin.system.alertsTitle') }}
    </h2>
    <p class="text-sm text-muted">
      {{ translate('admin.system.alertsLead') }}
    </p>
    <ul
      v-if="alerts.length"
      class="grid gap-1.5 sm:gap-2"
    >
      <li
        v-for="alert in alerts"
        :key="alert.fingerprint"
        class="glass-soft flex flex-wrap items-center gap-2 px-3 py-2"
        :class="alert.resolvedAt ? 'opacity-70' : 'border-bad/40'"
      >
        <button
          type="button"
          class="min-w-0 flex-1 cursor-pointer rounded-lg text-left focus-visible:outline-2 focus-visible:outline-gold-400"
          :aria-label="`${translate('admin.system.alertOpen')}: ${alert.summary}`"
          @click="emit('open', alert.fingerprint)"
        >
          <span class="block font-bold">{{ translateKind(alert.kind) }}</span>
          <span class="block break-words text-sm">{{ alert.summary }}</span>
          <span class="block text-xs text-muted">
            {{ translate('admin.system.alertOccurrences', { count: alert.occurrences, date: formatShortDateTime(alert.lastSeenAt) }) }}
            <template v-if="alert.resolvedAt"> · {{ translate('admin.system.alertResolved', { date: formatShortDateTime(alert.resolvedAt) }) }}</template>
          </span>
        </button>
        <span class="flex flex-wrap gap-1.5">
          <button
            type="button"
            class="btn btn-ghost btn-sm"
            @click="emit('open', alert.fingerprint)"
          >
            <LottieIcon name="search" /> {{ translate('admin.system.alertOpen') }}
          </button>
          <button
            v-if="!alert.resolvedAt"
            type="button"
            class="btn btn-ghost btn-sm"
            @click="emit('dismiss', alert.fingerprint)"
          >
            {{ translate('admin.system.alertDismiss') }}
          </button>
        </span>
      </li>
    </ul>
    <p
      v-else
      class="text-sm text-ok"
    >
      {{ translate('admin.system.alertsEmpty') }}
    </p>
  </section>
</template>
