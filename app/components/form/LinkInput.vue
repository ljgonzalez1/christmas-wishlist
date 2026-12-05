<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import { detectPlatform } from '~/utils/pwa/platform-detection'

/**
 * A link field. On iPhone and iPad a long press on an empty field rarely offers "Paste" (it takes tap, wait, tap,
 * wait), so there a "Paste" button reads the clipboard: iOS shows its own one-tap "Paste" bubble to allow it.
 */
const model = defineModel<string>({ required: true })
defineProps<{ id: string, required?: boolean, invalid?: boolean, describedby?: string, placeholder?: string }>()
const { translate } = useI18n()
const input = useTemplateRef<HTMLInputElement>('input')
// Known only in the browser: rendered after hydration, so server and client markup match
const canPaste = ref(false)

onMounted(() => {
  const { platform } = detectPlatform()
  canPaste.value = (platform === 'ios' || platform === 'ipados') && typeof navigator.clipboard?.readText === 'function'
})

async function pasteLink(): Promise<void> {
  const text = await navigator.clipboard.readText().catch(() => '')
  const link = text.trim().split(/\s+/).find(part => /^https?:\/\//i.test(part)) ?? text.trim()
  if (link) model.value = link.slice(0, 2048)
  input.value?.focus()
}
</script>

<template>
  <div class="relative">
    <input
      :id="id"
      ref="input"
      v-model="model"
      class="input"
      :class="canPaste ? 'pr-20' : ''"
      type="url"
      inputmode="url"
      maxlength="2048"
      autocapitalize="off"
      autocorrect="off"
      spellcheck="false"
      :required="required"
      :placeholder="placeholder"
      :aria-invalid="invalid"
      :aria-describedby="describedby"
    >
    <button
      v-if="canPaste"
      type="button"
      class="btn btn-ghost btn-sm absolute inset-y-1 right-1 min-h-0 px-3"
      @click="pasteLink"
    >
      {{ translate('common.paste') }}
    </button>
  </div>
</template>
