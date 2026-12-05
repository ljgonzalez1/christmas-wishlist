<script setup lang="ts">
import { PAGE_PATHS } from '#shared/constants/routes'
import { useI18n } from '~/composables/i18n'
import { useToast } from '~/composables/toast'
import { sanitizeRedirect } from '~/utils/navigation-paths'

/** Share an internal link: copy it or hand it to the device's share sheet (WhatsApp, mail, messages…). */
const props = defineProps<{ open: boolean, path: string, title: string, text?: string }>()
const emit = defineEmits<{ close: [] }>()
const { translate } = useI18n()
const toast = useToast()
// The real origin is only known in the browser; the dialog never opens during server rendering
const origin = ref('')
const canUseShareSheet = ref(false)
const shareUrl = computed(() => {
  const path = sanitizeRedirect(props.path, PAGE_PATHS.home)
  return origin.value ? new URL(path, origin.value).href : path
})

onMounted(() => {
  origin.value = window.location.origin
  canUseShareSheet.value = typeof navigator.share === 'function'
})

async function copyLink(): Promise<void> {
  try {
    await navigator.clipboard.writeText(shareUrl.value)
    toast.showSuccess(translate('share.copied'))
  }
  catch {
    toast.showError(translate('share.copyFailed'))
  }
}

async function openShareSheet(): Promise<void> {
  try {
    await navigator.share({ title: props.title, text: props.text ?? props.title, url: shareUrl.value })
  }
  catch {
    // Cancelled by the person
  }
}

function selectAllText(event: FocusEvent): void {
  (event.target as HTMLInputElement).select()
}
</script>

<template>
  <BaseModal
    :open="open"
    :title="title"
    size="sm"
    @close="emit('close')"
  >
    <div class="grid justify-items-center gap-4 text-center">
      <p class="text-sm text-muted">
        {{ translate('share.hint') }}
      </p>
      <input
        :value="shareUrl"
        readonly
        class="input text-center text-sm"
        :aria-label="translate('share.linkAria')"
        @focus="selectAllText"
      >
      <div class="flex flex-wrap justify-center gap-2">
        <button
          type="button"
          class="btn btn-ghost btn-sm"
          @click="copyLink"
        >
          <LottieIcon name="copy" />{{ translate('share.copy') }}
        </button>
        <button
          v-if="canUseShareSheet"
          type="button"
          class="btn btn-primary btn-sm"
          @click="openShareSheet"
        >
          <LottieIcon name="share" />{{ translate('share.share') }}
        </button>
      </div>
    </div>
  </BaseModal>
</template>
