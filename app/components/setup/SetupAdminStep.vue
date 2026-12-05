<script setup lang="ts">
import type { SetupWizard } from '~/composables/setup-wizard'
import { useI18n } from '~/composables/i18n'

/**
 * The first account, the administrator: its username can be changed later in the panel, and ANY password is
 * accepted (no rules, no strength bar, no warnings); only both fields must match.
 */
const props = defineProps<{ wizard: SetupWizard, errors: Record<string, string> }>()
const admin = toRef(props.wizard.values, 'admin')
const { translate } = useI18n()
const passwordIds = { password: useId(), confirmation: useId() }
const TEXT_FIELDS = [
  { key: 'username', labelKey: 'common.username', hintKey: 'setup.adminUsernameHint', autocomplete: 'username', type: 'text', wide: true },
  { key: 'givenNames', labelKey: 'common.givenNames', hintKey: null, autocomplete: 'given-name', type: 'text', wide: false },
  { key: 'familyNames', labelKey: 'common.familyNames', hintKey: null, autocomplete: 'family-name', type: 'text', wide: false },
  { key: 'email', labelKey: 'common.email', hintKey: null, autocomplete: 'email', type: 'email', wide: true },
] as const
</script>

<template>
  <div class="grid gap-3 sm:grid-cols-2">
    <FormField
      v-for="field in TEXT_FIELDS"
      :key="field.key"
      v-slot="{ id, describedBy, isInvalid }"
      :required="field.key !== 'familyNames'"
      :optional="!(field.key !== 'familyNames')"
      :label="translate(field.labelKey)"
      :hint="field.hintKey ? translate(field.hintKey) : ''"
      :error="errors[field.key]"
      :class="field.wide ? 'sm:col-span-2' : ''"
    >
      <input
        :id="id"
        v-model="admin[field.key]"
        class="input"
        :type="field.type"
        :autocomplete="field.autocomplete"
        :autocapitalize="field.key === 'username' || field.key === 'email' ? 'off' : undefined"
        :spellcheck="field.key === 'username' ? 'false' : undefined"
        :aria-invalid="isInvalid"
        :aria-describedby="describedBy"
      >
    </FormField>
    <PasswordField
      :id="passwordIds.password"
      v-model="admin.password"
      :label="translate('settings.newPassword')"
      autocomplete="new-password"
      required
      :error="errors.password"
    />
    <PasswordField
      :id="passwordIds.confirmation"
      v-model="admin.passwordConfirm"
      :label="translate('settings.repeatPassword')"
      autocomplete="new-password"
      required
      :error="errors.passwordConfirm"
    />
    <p class="hint sm:col-span-2">
      {{ translate('setup.adminHint') }}
    </p>
  </div>
</template>
