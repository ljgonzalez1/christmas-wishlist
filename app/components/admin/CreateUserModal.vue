<script setup lang="ts">
import type { AdminAccountView } from '#shared/contracts/admin'
import { useI18n } from '~/composables/i18n'
import { useMemberCreationForm } from '~/composables/member-creation-form'
import { useSiteSettings } from '~/composables/site-settings'

/** The admin creates an account that is active at once; a welcome e-mail (never with the password) is optional. */
defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [], created: [account: AdminAccountView] }>()
const { translate } = useI18n()
const required = computed(() => useSiteSettings().value.accountRequiredFields)
const formId = useId()
const fieldIds = { username: useId(), password: useId(), email: useId(), name: useId(), nickname: useId(), locale: useId() }
const { values, passwordDecision, isSaving, errors, fillGeneratedPassword, submitMemberForm } = useMemberCreationForm(account => emit('created', account))
const { fieldErrors, formError } = errors
</script>

<template>
  <BaseModal
    :open="open"
    :title="translate('admin.create.title')"
    size="md"
    @close="emit('close')"
  >
    <form
      :id="formId"
      method="post"
      class="grid gap-3 sm:grid-cols-2 sm:gap-4"
      novalidate
      @submit.prevent="submitMemberForm"
    >
      <p class="text-sm text-muted sm:col-span-2">
        {{ translate('admin.create.lead') }}
      </p>
      <div>
        <label
          :for="fieldIds.username"
          class="label"
        >{{ translate('common.username') }}<RequiredMark :is-required="true" /></label>
        <input
          :id="fieldIds.username"
          v-model="values.username"
          class="input"
          autocomplete="off"
          autocapitalize="off"
          maxlength="32"
          :aria-invalid="!!fieldErrors.username"
          :aria-describedby="fieldErrors.username ? `${fieldIds.username}-error` : undefined"
        >
        <p class="hint">
          {{ translate('admin.create.usernameHint') }}
        </p>
        <FieldError
          :id="`${fieldIds.username}-error`"
          :message="fieldErrors.username"
        />
      </div>
      <div class="sm:col-span-2">
        <PasswordField
          :id="fieldIds.password"
          v-model="values.password"
          v-model:decision="passwordDecision"
          :label="`${translate('common.password')} *`"
          autocomplete="new-password"
          show-rules
          :username="values.username"
          :name="`${values.givenNames} ${values.familyNames}`.trim()"
          :email="values.email"
          :error="fieldErrors.password"
        />
        <button
          type="button"
          class="btn btn-ghost btn-sm mt-1"
          @click="fillGeneratedPassword"
        >
          {{ translate('admin.create.generate') }}
        </button>
      </div>
      <div>
        <label
          :for="fieldIds.email"
          class="label"
        >{{ translate('common.email') }}<RequiredMark :is-required="required.email" /></label>
        <input
          :id="fieldIds.email"
          v-model="values.email"
          type="email"
          class="input"
          autocomplete="off"
          autocapitalize="off"
          :aria-invalid="!!fieldErrors.email"
          :aria-describedby="fieldErrors.email ? `${fieldIds.email}-error` : undefined"
        >
        <FieldError
          :id="`${fieldIds.email}-error`"
          :message="fieldErrors.email"
        />
      </div>
      <NameFields
        v-model:given-names="values.givenNames"
        v-model:family-names="values.familyNames"
        :errors="fieldErrors"
      />
      <div>
        <label
          :for="fieldIds.nickname"
          class="label"
        >{{ translate('settings.nickname') }}<RequiredMark :is-required="required.nickname" /></label>
        <input
          :id="fieldIds.nickname"
          v-model="values.nickname"
          class="input"
          maxlength="40"
        >
      </div>
      <div>
        <label
          :for="fieldIds.locale"
          class="label"
        >{{ translate('lang.regional') }}<RequiredMark :is-required="false" /></label>
        <LocaleSelect
          :id="fieldIds.locale"
          v-model="values.locale"
        />
      </div>
      <SettingSwitch
        v-model="values.mustChangePassword"
        class="sm:col-span-2"
        :label="translate('admin.create.mustChange')"
        :hint="translate('admin.create.mustChangeHint')"
      />
      <SettingSwitch
        v-model="values.notifyByEmail"
        class="sm:col-span-2"
        :label="translate('admin.create.notify')"
        :hint="translate('admin.create.notifyHint')"
        :disabled="!values.email"
      />
      <p
        v-if="formError"
        class="field-error sm:col-span-2"
        role="alert"
      >
        {{ formError }}
      </p>
      <RequiredLegend class="col-span-full" />
    </form>
    <template #footer>
      <button
        type="button"
        class="btn btn-ghost"
        @click="emit('close')"
      >
        {{ translate('common.cancel') }}
      </button>
      <button
        type="submit"
        :form="formId"
        class="btn btn-primary"
        :disabled="isSaving"
      >
        {{ isSaving ? translate('common.processing') : translate('admin.create.submit') }}
      </button>
    </template>
  </BaseModal>
</template>
