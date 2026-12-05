<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import { useIsMounted } from '~/composables/mounted'
import { useInstallDialogOpen, usePwa } from '~/composables/pwa'
import { useToast } from '~/composables/toast'
import { INSTALL_PLATFORMS, listInstallSteps } from '~/utils/pwa/install-steps'
import type { PwaPlatform } from '~/utils/pwa/platform-detection'

/**
 * "Install as an app", only while the site is NOT running as an installed app: the browser's own dialog where
 * one exists, and the steps everywhere else (every platform has its quirks).
 */
const props = withDefaults(defineProps<{ embedded?: boolean }>(), { embedded: false })
const { translate } = useI18n()
const toast = useToast()
const isInstallDialogOpen = useInstallDialogOpen()
const { platformInfo, isInstalled, canPrompt, promptInstallation } = usePwa()
const isMounted = useIsMounted()
const selectedPlatform = ref<PwaPlatform>('android')
const isInstalling = ref(false)
const steps = computed(() => listInstallSteps(selectedPlatform.value, platformInfo.value).map(key => translate(key)))

watch(() => platformInfo.value.platform, (platform) => {
  if (INSTALL_PLATFORMS.some(option => option.platform === platform)) selectedPlatform.value = platform
}, { immediate: true })

/** Safari's share sheet is how Apple devices install (and the first Mac step). */
function selectStepIcon(stepIndex: number): PwaPlatform | 'safari' {
  const usesSafari = selectedPlatform.value === 'ios' || selectedPlatform.value === 'ipados' || (selectedPlatform.value === 'macos' && stepIndex === 0)
  return usesSafari ? 'safari' : selectedPlatform.value
}

async function installNow(): Promise<void> {
  isInstalling.value = true
  try {
    if (await promptInstallation() !== 'accepted') return
    toast.showSuccess(translate('install.done'))
    isInstallDialogOpen.value = false
  }
  finally {
    isInstalling.value = false
  }
}
</script>

<template>
  <section
    v-if="isMounted && (props.embedded || !isInstalled)"
    class="grid gap-3 sm:gap-4"
    :class="props.embedded ? '' : 'card'"
    :aria-label="translate('install.title')"
  >
    <div class="flex flex-wrap items-center gap-3 sm:gap-4">
      <AppLogo class="size-11 shrink-0 drop-shadow-lg sm:size-14" />
      <div class="min-w-0 flex-1">
        <h2
          v-if="!props.embedded"
          class="section-title"
        >
          {{ translate('install.title') }}
        </h2>
        <p class="text-muted">
          {{ translate('install.lead') }}
        </p>
      </div>
      <button
        v-if="canPrompt"
        type="button"
        class="btn btn-primary"
        :disabled="isInstalling"
        @click="installNow"
      >
        {{ translate('install.button') }}
      </button>
    </div>
    <p class="glass-soft p-3 text-sm">
      {{ translate('install.quirks') }}
    </p>
    <div
      role="tablist"
      :aria-label="translate('install.choose')"
      class="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1"
    >
      <button
        v-for="option in INSTALL_PLATFORMS"
        :key="option.platform"
        type="button"
        role="tab"
        :aria-selected="selectedPlatform === option.platform"
        class="btn btn-sm shrink-0"
        :class="selectedPlatform === option.platform ? 'btn-primary' : 'btn-ghost'"
        @click="selectedPlatform = option.platform"
      >
        <PlatformIcon
          :platform="option.platform"
          class="size-5"
        />
        {{ option.label }}
        <span
          v-if="option.platform === platformInfo.platform"
          class="sr-only"
        >({{ translate('install.thisDevice') }})</span>
      </button>
    </div>
    <ol
      role="tabpanel"
      class="grid gap-2"
    >
      <li
        v-for="(step, stepIndex) in steps"
        :key="stepIndex"
        class="glass-soft flex items-start gap-3 p-3"
      >
        <PlatformIcon
          :platform="selectStepIcon(stepIndex)"
          class="mt-0.5 size-6 shrink-0 text-primary"
        />
        <span class="min-w-0 whitespace-pre-line">{{ step }}</span>
      </li>
    </ol>
  </section>
</template>
