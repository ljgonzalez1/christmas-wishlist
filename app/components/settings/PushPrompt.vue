<script setup lang="ts">
import { faBell } from '@fortawesome/free-solid-svg-icons'
import { useI18n } from '~/composables/i18n'
import { usePushNotifications } from '~/composables/push-notifications'
import { useSession } from '~/composables/session'
import { useToast } from '~/composables/toast'
import { runWhenSiteReady } from '~/utils/app-events'
import { readStoredValue, writeStoredValue } from '~/utils/site-storage'

/**
 * Turns notifications on by itself once a member is signed in, on every device, page and installed app (16.9.0: on
 * by default unless the admin turned push off): an earlier "allow" is renewed silently; Chrome/Edge ask at once (their
 * own prompt); Safari and Firefox need a tap, so a small card offers it ("Not now" waits a day). iPhone/iPad outside
 * the installed app are told how in Settings instead.
 */
const ASKED_KEY = 'ln-push-asked'
const SNOOZE_KEY = 'ln-push-snooze'
const SNOOZE_MS = 24 * 60 * 60 * 1000
const APPEAR_DELAY_MS = 2500
const { translate } = useI18n()
const toast = useToast()
const { isMember } = useSession()
const push = usePushNotifications()
const isCardVisible = ref(false)
const isInstallHintShown = useState<boolean>('ln-install-hint-shown', () => false)

async function startAutomatically(): Promise<void> {
  if (!isMember.value || !push.isEnabledBySite.value) return
  await push.refreshState()
  if (push.readiness.value !== 'ready' || push.permission.value === 'denied') return
  if (push.permission.value === 'granted') {
    await push.subscribe()
    return
  }
  if (push.canAskWithoutGesture() && !readStoredValue('local', ASKED_KEY)) {
    writeStoredValue('local', ASKED_KEY, '1')
    if (await push.subscribe() === 'enabled') toast.showSuccess(translate('push.enabled'))
    return
  }
  isCardVisible.value = Date.now() >= Number(readStoredValue('local', SNOOZE_KEY) ?? 0)
}

async function subscribeFromCard(): Promise<void> {
  isCardVisible.value = false
  const outcome = await push.subscribe()
  if (outcome === 'enabled') toast.showSuccess(translate('push.enabled'))
  else if (outcome === 'blocked') toast.showError(translate('push.blocked'))
  else if (outcome === 'failed') toast.showError(translate('push.failed'))
}

function snooze(): void {
  isCardVisible.value = false
  writeStoredValue('local', SNOOZE_KEY, String(Date.now() + SNOOZE_MS))
}

onMounted(() => runWhenSiteReady(() => window.setTimeout(() => void startAutomatically(), APPEAR_DELAY_MS)))
watch(() => push.isEnabledBySite.value && isMember.value, (isOn) => {
  if (isOn) void startAutomatically()
})
</script>

<template>
  <Transition name="menu">
    <div
      v-if="isCardVisible && !isInstallHintShown"
      class="ln-floating-card glass-strong fixed inset-x-2 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-50 grid gap-2 p-3 portrait-phone:bottom-[calc(4.25rem+env(safe-area-inset-bottom))] sm:inset-x-auto sm:right-4 sm:w-[24rem]"
      role="dialog"
      :aria-label="translate('push.promptTitle')"
    >
      <p class="flex items-center gap-2 font-bold">
        <FaIcon
          :icon="faBell"
          class="text-gold-500"
        />{{ translate('push.promptTitle') }}
      </p>
      <p class="text-sm text-muted">
        {{ translate('push.promptBody') }}
      </p>
      <div class="actions">
        <button
          type="button"
          class="btn btn-primary btn-sm"
          @click="subscribeFromCard"
        >
          {{ translate('push.enable') }}
        </button>
        <button
          type="button"
          class="btn btn-ghost btn-sm"
          @click="snooze"
        >
          {{ translate('push.later') }}
        </button>
      </div>
    </div>
  </Transition>
</template>
