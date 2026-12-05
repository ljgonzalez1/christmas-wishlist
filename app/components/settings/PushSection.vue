<script setup lang="ts">
import { faBell, faBellSlash } from '@fortawesome/free-solid-svg-icons'
import { useI18n } from '~/composables/i18n'
import { usePushNotifications } from '~/composables/push-notifications'
import { usePushService } from '~/composables/services'
import { useToast } from '~/composables/toast'

/** Notifications on THIS device: state, on/off and a test. Hidden while the admin keeps push off. */
const { translate } = useI18n()
const toast = useToast()
const push = usePushNotifications()
const pushService = usePushService()
const isBusy = ref(false)
const isMounted = ref(false)

async function run(action: () => Promise<void>): Promise<void> {
  isBusy.value = true
  try {
    await action()
  }
  finally {
    isBusy.value = false
  }
}

const subscribeHere = (): Promise<void> => run(async () => {
  const outcome = await push.subscribe()
  if (outcome === 'enabled') toast.showSuccess(translate('push.enabled'))
  else if (outcome === 'blocked') toast.showError(translate('push.blocked'))
  else toast.showError(translate('push.failed'))
})
const unsubscribeHere = (): Promise<void> => run(() => push.unsubscribe())
const sendTest = (): Promise<void> => run(async () => {
  const { delivered } = await pushService.sendTest()
  toast.showSuccess(translate('push.testSent', { count: delivered }))
})

onMounted(async () => {
  await push.refreshState()
  isMounted.value = true
})
</script>

<template>
  <section
    v-if="isMounted && push.isEnabledBySite.value && push.readiness.value !== 'unsupported'"
    class="card grid gap-3"
  >
    <h2 class="section-title flex items-center gap-2">
      <FaIcon :icon="push.isSubscribed.value ? faBell : faBellSlash" />{{ translate('push.sectionTitle') }}
    </h2>
    <p
      v-if="push.readiness.value === 'needsInstall'"
      class="text-muted"
    >
      {{ translate('push.iosInstall') }}
    </p>
    <p
      v-else-if="push.permission.value === 'denied'"
      class="text-muted"
    >
      {{ translate('push.blocked') }}
    </p>
    <template v-else>
      <p class="font-semibold">
        {{ push.isSubscribed.value ? translate('push.stateOn') : translate('push.stateOff') }}
      </p>
      <div class="actions">
        <button
          v-if="!push.isSubscribed.value"
          type="button"
          class="btn btn-primary btn-sm"
          :disabled="isBusy"
          @click="subscribeHere"
        >
          {{ translate('push.enable') }}
        </button>
        <template v-else>
          <button
            type="button"
            class="btn btn-ghost btn-sm"
            :disabled="isBusy"
            @click="sendTest"
          >
            {{ translate('push.test') }}
          </button>
          <button
            type="button"
            class="btn btn-ghost btn-sm"
            :disabled="isBusy"
            @click="unsubscribeHere"
          >
            {{ translate('push.disable') }}
          </button>
        </template>
      </div>
    </template>
  </section>
</template>
