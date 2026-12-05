<script setup lang="ts">
import type { PasswordDecision } from '#shared/password/evaluation-types'
import { useI18n } from '~/composables/i18n'

/** The new password (with the live checklist and strength) and its repetition. */
const password = defineModel<string>({ required: true })
const passwordConfirm = defineModel<string>('confirmation', { required: true })
const decision = defineModel<PasswordDecision | null>('decision', { required: true })
withDefaults(defineProps<{
  username?: string | null
  name?: string | null
  email?: string | null
  errors: Record<string, string>
  /** The administrator's password: its rules are only warnings */
  admin?: boolean
}>(), { username: null, name: null, email: null, admin: false })
const { translate } = useI18n()
const fieldIds = { password: useId(), confirmation: useId() }
</script>

<template>
  <PasswordField
    :id="fieldIds.password"
    v-model="password"
    v-model:decision="decision"
    :label="translate('settings.newPassword')"
    autocomplete="new-password"
    show-rules
    :username="username"
    :name="name"
    :email="email"
    :admin="admin"
    :error="errors.password"
  />
  <PasswordField
    :id="fieldIds.confirmation"
    v-model="passwordConfirm"
    :label="translate('settings.repeatPassword')"
    autocomplete="new-password"
    :error="errors.passwordConfirm"
  />
</template>
