<script setup lang="ts">
import { useI18n } from '~/composables/i18n'

/** The admin's own password, asked again before a change that could move data elsewhere or lock people out. */
const password = defineModel<string>({ required: true })
defineProps<{ error?: string }>()
const { translate } = useI18n()
const fieldId = useId()
</script>

<template>
  <div class="grid gap-1 sm:max-w-sm">
    <PasswordField
      :id="fieldId"
      v-model="password"
      :label="translate('admin.infrastructure.confirmPassword')"
      autocomplete="current-password"
      :error="error"
    />
    <p class="hint">
      {{ translate('admin.infrastructure.confirmPasswordHint') }}
    </p>
  </div>
</template>
