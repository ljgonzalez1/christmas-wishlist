<script setup lang="ts">
import { useConnectivityNotices, type ConnectivityNoticeKind } from '~/composables/connectivity'
import { useI18n } from '~/composables/i18n'

/** Short notices from the top: a slow link (yellow), a passing problem (whose side it is on), back online (green). */
const notices = useConnectivityNotices()
const { translate } = useI18n()
const STYLES: Record<ConnectivityNoticeKind, { icon: string, tone: string }> = {
  slow: { icon: '🐢', tone: 'is-slow' },
  unstableNetwork: { icon: '📶', tone: 'is-unstable' },
  unstableServer: { icon: '🛠️', tone: 'is-unstable' },
  backRefreshed: { icon: '✅', tone: 'is-back' },
  maintenanceOver: { icon: '✅', tone: 'is-back' },
}

function dismissNotice(noticeId: number): void {
  notices.value = notices.value.filter(notice => notice.id !== noticeId)
}
</script>

<template>
  <div
    class="ln-connectivity-toasts"
    aria-live="polite"
  >
    <TransitionGroup name="ln-drop">
      <button
        v-for="notice in notices"
        :key="notice.id"
        type="button"
        class="ln-connectivity-toast"
        :class="STYLES[notice.kind].tone"
        role="status"
        @click="dismissNotice(notice.id)"
      >
        <span aria-hidden="true">{{ STYLES[notice.kind].icon }}</span>
        <span class="min-w-0 flex-1 text-left">{{ translate(`connectivity.${notice.kind}`) }}</span>
      </button>
    </TransitionGroup>
  </div>
</template>
