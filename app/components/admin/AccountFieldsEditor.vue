<script setup lang="ts">
import { ACCOUNT_FIELDS, type AccountField, type RequiredFields } from '#shared/domain/required-fields'
import { useI18n } from '~/composables/i18n'

/**
 * Which data new accounts must have. Changing them never breaks what is already saved: accounts without a field keep
 * working and show a placeholder where the value would be.
 */
const props = defineProps<{ account: RequiredFields<AccountField> }>()
const { translate } = useI18n()
const accountForm = toRef(props, 'account')
</script>

<template>
  <fieldset>
    <legend class="mb-1 text-sm font-bold uppercase tracking-wide text-muted">
      {{ translate('admin.settings.accountRequiredTitle') }}
    </legend>
    <div class="grid content-start gap-1.5">
      <p class="text-sm text-muted">
        {{ translate('admin.settings.accountAlwaysRequired') }}
      </p>
      <div class="grid gap-1.5 md:grid-cols-2 xl:grid-cols-3">
        <SettingSwitch
          v-for="accountField in ACCOUNT_FIELDS"
          :key="accountField"
          v-model="accountForm[accountField]"
          :label="translate(`admin.settings.accountField.${accountField}`)"
          :hint="accountField === 'email' ? translate('admin.settings.emailFieldHint') : undefined"
        />
      </div>
    </div>
  </fieldset>
</template>
