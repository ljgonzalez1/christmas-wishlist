<script setup lang="ts">
import { TUNING } from '#shared/config/tuning'
import { PAGE_PATHS } from '#shared/constants/routes'
import { useI18n } from '~/composables/i18n'
import { useInstallDialogOpen, usePwa } from '~/composables/pwa'
import { useSession } from '~/composables/session'
import { useSiteSettings } from '~/composables/site-settings'
import { runWhenSiteReady } from '~/utils/app-events'
import { readStoredValue, writeStoredValue } from '~/utils/site-storage'

/**
 * A small invitation to install the app, a few seconds after the site is ready, when the browser can install it
 * and it is not installed yet (and while the admin keeps it on). iPhone/iPad have no install API, so "How" opens
 * the steps. "Not now" hides it for 30 days.
 */
const SNOOZE_KEY = 'ln-install-hint'
const SNOOZE_MS = TUNING.appComponentsSettingsInstallHint.SNOOZE_MS
const APPEAR_DELAY_MS = TUNING.appComponentsSettingsInstallHint.APPEAR_DELAY_MS
const { translate } = useI18n()
const { platformInfo, isInstalled, canPrompt, promptInstallation } = usePwa()
// Members on phones have the bottom bar: the hint floats above it
const { isMember } = useSession()
const isInstallDialogOpen = useInstallDialogOpen()
const settings = useSiteSettings()
const route = useRoute()
const isDue = ref(false)
const isApple = computed(() => platformInfo.value.platform === 'ios' || platformInfo.value.platform === 'ipados')
const deviceName = computed(() => (platformInfo.value.platform === 'ipados' ? 'iPad' : 'iPhone'))
// Not while signing in or installing the site (nothing to install yet)
const isHiddenOnThisPage = computed(() => [PAGE_PATHS.signIn, PAGE_PATHS.setup, '/split'].some(path => route.path.startsWith(path)))
const isVisible = computed(() => settings.value.installNotice && isDue.value && !isInstalled.value && !isHiddenOnThisPage.value && (isApple.value || canPrompt.value))
/** The notifications card waits while this one is shown (they would sit on top of each other) */
const isShown = useState<boolean>('ln-install-hint-shown', () => false)
watch(isVisible, (visible) => {
  isShown.value = visible
}, { immediate: true })

function checkSnooze(): void {
  const snoozedUntil = Number(readStoredValue('local', SNOOZE_KEY) ?? 0)
  if (Date.now() >= snoozedUntil) isDue.value = true
}

onMounted(() => runWhenSiteReady(() => window.setTimeout(checkSnooze, APPEAR_DELAY_MS)))

function snoozeHint(): void {
  isDue.value = false
  writeStoredValue('local', SNOOZE_KEY, String(Date.now() + SNOOZE_MS))
}

async function startInstallation(): Promise<void> {
  if (!canPrompt.value) {
    isInstallDialogOpen.value = true
    return
  }
  if (await promptInstallation() !== 'unavailable') snoozeHint()
}
</script>

<template>
  <Transition name="menu">
    <aside
      v-if="isVisible"
      class="ln-floating-card glass-strong fixed inset-x-2 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-50 flex items-center gap-3 p-2.5 sm:inset-x-auto sm:right-4 sm:w-[24rem]"
      :class="isMember ? 'portrait-phone:bottom-[calc(4.25rem+env(safe-area-inset-bottom))]' : ''"
      :aria-label="translate('install.title')"
    >
      <AppLogo class="size-10 shrink-0" />
      <p class="min-w-0 flex-1 text-sm leading-snug">
        {{ isApple ? translate('install.hintIos', { device: deviceName }) : translate('install.hintAndroid') }}
      </p>
      <div class="flex shrink-0 flex-col gap-1">
        <button
          type="button"
          class="btn btn-primary btn-sm min-h-8 px-3"
          @click="startInstallation"
        >
          {{ canPrompt ? translate('install.button') : translate('install.how') }}
        </button>
        <button
          type="button"
          class="btn btn-ghost btn-sm min-h-8 px-3"
          @click="snoozeHint"
        >
          {{ translate('install.later') }}
        </button>
      </div>
    </aside>
  </Transition>
</template>
