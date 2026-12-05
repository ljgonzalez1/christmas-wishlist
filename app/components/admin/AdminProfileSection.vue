<script setup lang="ts">
import type { OwnAccount } from '#shared/contracts/account'
import { useAdminProfileForm } from '~/composables/admin-own-account'
import { useI18n } from '~/composables/i18n'
import { useOwnAvatar } from '~/composables/own-avatar'

const props = defineProps<{ account: OwnAccount }>()
const { translate, siteLocaleProfile } = useI18n()
const { values, errors, saveAdminProfile } = useAdminProfileForm(props.account)
const { changeOwnAvatar } = useOwnAvatar()
const { fieldErrors, formError } = errors
const fieldIds = { name: useId(), nickname: useId(), phone: useId(), locale: useId() }
</script>

<template>
  <section class="card grid gap-3 sm:gap-5">
    <AvatarEditor
      :name="`${values.givenNames} ${values.familyNames}`.trim() || account.name"
      :current-url="account.avatarUrl"
      confirm
      @change="changeOwnAvatar"
    />
    <form
      method="post"
      class="grid gap-3 sm:grid-cols-2 sm:gap-4"
      novalidate
      @submit.prevent="saveAdminProfile"
    >
      <NameFields
        v-model:given-names="values.givenNames"
        v-model:family-names="values.familyNames"
        :errors="fieldErrors"
      />
      <div>
        <label
          :for="fieldIds.nickname"
          class="label"
        >{{ translate('settings.nickname') }}<RequiredMark :is-required="false" /></label>
        <input
          :id="fieldIds.nickname"
          v-model="values.nickname"
          class="input"
          maxlength="40"
        >
      </div>
      <div>
        <label
          :for="fieldIds.phone"
          class="label"
        >{{ translate('settings.phone') }}<RequiredMark :is-required="false" /></label>
        <PhoneInput
          :id="fieldIds.phone"
          v-model="values.phone"
          :invalid="!!fieldErrors.phone"
        />
        <p class="hint">
          {{ translate('settings.phoneHint', { example: siteLocaleProfile.phoneExample }) }}
        </p>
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
      <p
        v-if="formError"
        class="field-error sm:col-span-2"
        role="alert"
      >
        {{ formError }}
      </p>
      <div class="sm:col-span-2">
        <button
          type="submit"
          class="btn btn-primary"
        >
          {{ translate('common.saveChanges') }}
        </button>
      </div>
    </form>
  </section>
</template>
