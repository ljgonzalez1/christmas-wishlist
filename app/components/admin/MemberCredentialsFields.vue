<script setup lang="ts">
import type { PasswordDecision } from '#shared/password/evaluation-types'
import type { MemberAccountValues } from '~/composables/member-account-form'
import { useI18n } from '~/composables/i18n'

/** E-mail (changes at once) and, only for accounts without e-mail, a new password; plus "change it at next sign-in". */
const props = defineProps<{ values: MemberAccountValues, username: string, willHaveEmail: boolean, fieldErrors: Record<string, string> }>()
const decision = defineModel<PasswordDecision | null>('decision', { required: true })
const { translate } = useI18n()
const form = toRef(props, 'values')
const fieldIds = { email: useId(), password: useId() }
</script>

<template>
  <div class="sm:col-span-2">
    <label
      :for="fieldIds.email"
      class="label"
    >{{ translate('common.email') }}<RequiredMark :is-required="false" /></label>
    <input
      :id="fieldIds.email"
      v-model="form.email"
      class="input"
      type="email"
      autocomplete="off"
      autocapitalize="off"
      :aria-invalid="!!fieldErrors.email"
      :aria-describedby="fieldErrors.email ? `${fieldIds.email}-error` : undefined"
    >
    <p class="hint">
      {{ translate('admin.userEdit.emailDirect') }} {{ translate('admin.userEdit.emptyAllowed') }}
    </p>
    <FieldError
      :id="`${fieldIds.email}-error`"
      :message="fieldErrors.email"
    />
  </div>
  <fieldset class="glass-soft p-3 sm:col-span-2 sm:p-4">
    <legend class="label px-1">
      {{ translate('common.password') }}
    </legend>
    <div class="grid gap-2.5 sm:gap-3">
      <PasswordField
        v-if="!willHaveEmail"
        :id="fieldIds.password"
        v-model="form.password"
        v-model:decision="decision"
        :label="translate('admin.userEdit.setPassword')"
        autocomplete="new-password"
        show-rules
        :username="username"
        :name="`${form.givenNames} ${form.familyNames}`.trim()"
        :email="form.email"
        :error="fieldErrors.password"
      />
      <p
        v-else
        class="text-sm text-muted"
      >
        {{ translate('admin.userEdit.passwordByEmail') }}
      </p>
      <SettingSwitch
        v-model="form.mustChangePassword"
        :label="translate('admin.create.mustChange')"
        :hint="translate('admin.create.mustChangeHint')"
      />
      <p class="text-sm text-muted">
        {{ translate('admin.userEdit.signsOut') }}
      </p>
    </div>
  </fieldset>
</template>
