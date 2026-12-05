<script setup lang="ts">
import { useActiveSessions } from '~/composables/active-sessions'
import { useI18n } from '~/composables/i18n'

/**
 * Where the account is signed in. While the admin acts as this member, nothing can be closed. 16.11.1: each device
 * has its own session; "sign out on every device" (this one included) next to "sign out the others".
 */
defineProps<{ isReadOnly: boolean }>()
const { translate, formatShortDateTime } = useI18n()
const { sessions, describeSession, revokeSession, revokeOtherSessions, revokeAllSessions } = useActiveSessions()
</script>

<template>
  <section class="card grid gap-3 sm:gap-4">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="section-title">
        {{ translate('settings.sessions') }}
      </h2>
      <span
        v-if="!isReadOnly"
        class="flex flex-wrap gap-2"
      >
        <button
          type="button"
          class="btn btn-ghost btn-sm"
          @click="revokeOtherSessions"
        >
          {{ translate('settings.closeOthers') }}
        </button>
        <button
          type="button"
          class="btn btn-ghost btn-sm text-bad"
          @click="revokeAllSessions"
        >
          {{ translate('settings.closeAll') }}
        </button>
      </span>
    </div>
    <p class="hint">
      {{ translate('settings.sessionsLead') }}
    </p>
    <ul class="grid gap-1.5 sm:gap-2">
      <li
        v-for="session in sessions"
        :key="session.id"
        class="glass-soft flex flex-wrap items-center gap-2 px-2.5 py-2 sm:px-3"
      >
        <span class="min-w-0 flex-1">
          <span class="font-semibold">{{ describeSession(session) }}</span>
          <span
            v-if="session.current"
            class="chip ml-1"
          >{{ translate('settings.thisDevice') }}</span>
          <span
            v-if="session.impersonation"
            class="chip ml-1"
          >{{ translate('settings.adminSession') }}</span>
          <span class="block text-sm text-muted">{{ translate('settings.lastActivity', { date: formatShortDateTime(session.lastSeenAt) }) }}<span v-if="session.ip">{{ translate('settings.ip', { ip: session.ip }) }}</span></span>
        </span>
        <button
          v-if="!session.current && !isReadOnly"
          type="button"
          class="btn btn-ghost btn-sm"
          @click="revokeSession(session.id)"
        >
          {{ translate('settings.closeSession') }}
        </button>
      </li>
    </ul>
  </section>
</template>
