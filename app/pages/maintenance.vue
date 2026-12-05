<script setup lang="ts">
import { PAGE_PATHS } from '#shared/constants/routes'
import { useI18n } from '~/composables/i18n'
import { useSession } from '~/composables/session'
import { useSiteSettings } from '~/composables/site-settings'
import { isSitePath } from '~/utils/access-rules'
import { askServiceWorker } from '~/utils/service-worker-messages'

/**
 * The site is closed for maintenance. 16.13.0: a member who has the page they asked for saved on this device is sent
 * straight to that copy (the service worker answers it, read-only, like offline: the blue bar says it is maintenance
 * and the site comes back by itself); without a copy this page stays. No "sign out" here: the session stays, and
 * signing out could not reach the server anyway.
 */
definePageMeta({ layout: 'auth' })
const { translate, formatShortDateTime } = useI18n()
const settings = useSiteSettings()
const { account, isAdmin } = useSession()
const route = useRoute()
const isOpeningCopy = ref(false)
useHead(() => ({ title: translate('maintenance.title') }))

onMounted(async () => {
  if (!account.value || isAdmin.value) return
  const next = isSitePath(route.query.next) ? route.query.next : PAGE_PATHS.home
  const saved = await askServiceWorker<{ saved?: boolean }>({ type: 'has-page', path: next })
  if (!saved?.saved) return
  isOpeningCopy.value = true
  await askServiceWorker({ type: 'mode', mode: 'maintenance' })
  window.location.replace(next)
})
</script>

<template>
  <div class="grid justify-items-center gap-3 text-center sm:gap-4">
    <p
      class="text-5xl sm:text-6xl"
      aria-hidden="true"
    >
      🛠️
    </p>
    <h1 class="title-display text-fluid-h1">
      {{ translate('maintenance.title') }}
    </h1>
    <p class="text-muted">
      {{ settings.maintenanceMessage || translate('maintenance.lead') }}
    </p>
    <p
      v-if="settings.maintenanceUntil"
      class="font-semibold"
    >
      {{ translate('maintenance.backAt', { date: formatShortDateTime(settings.maintenanceUntil) }) }}
    </p>
    <p
      v-if="isOpeningCopy"
      class="hint"
      role="status"
    >
      <span
        class="spinner"
        aria-hidden="true"
      /> {{ translate('maintenance.openingCopy') }}
    </p>
  </div>
</template>
