<script setup lang="ts">
import type { OwnAccount } from '#shared/contracts/account'
import { useI18n } from '~/composables/i18n'
import { useOwnAvatar } from '~/composables/own-avatar'
import { useOwnProfileForm } from '~/composables/own-profile-form'

/** Photo, name, nickname, the most gift options wanted and the gifting details (the budget lives in the finances since 16.6). The username is fixed. */
const props = defineProps<{ account: OwnAccount }>()
const { translate } = useI18n()
const { identity, details, errors, isSaving, saveOwnProfile } = useOwnProfileForm(props.account)
const { changeOwnAvatar } = useOwnAvatar()
const { fieldErrors, formError } = errors
const fieldIds = { name: useId(), nickname: useId(), maxOptions: useId() }
</script>

<template>
  <section class="card grid gap-3 sm:gap-5">
    <h2 class="section-title">
      {{ translate('settings.profile') }}
    </h2>
    <AvatarEditor
      :name="`${identity.givenNames} ${identity.familyNames}`.trim() || account.name"
      :current-url="account.avatarUrl"
      confirm
      @change="changeOwnAvatar"
    />
    <form
      method="post"
      class="grid gap-3 sm:grid-cols-2 sm:gap-4"
      novalidate
      @submit.prevent="saveOwnProfile"
    >
      <NameFields
        v-model:given-names="identity.givenNames"
        v-model:family-names="identity.familyNames"
        :errors="fieldErrors"
      />
      <div>
        <label
          :for="fieldIds.nickname"
          class="label"
        >{{ translate('settings.nickname') }}<RequiredMark :is-required="false" /></label>
        <input
          :id="fieldIds.nickname"
          v-model="identity.nickname"
          class="input"
          autocomplete="nickname"
          maxlength="40"
        >
      </div>
      <p class="text-sm text-muted sm:col-span-2">
        {{ account.username }} — {{ translate('settings.usernameFixed') }}
      </p>
      <div>
        <label
          :for="fieldIds.maxOptions"
          class="label"
        >{{ translate('settings.maxGiftOptions') }}<RequiredMark :is-required="false" /></label>
        <input
          :id="fieldIds.maxOptions"
          v-model.number="identity.maxGiftOptions"
          class="input"
          type="number"
          min="1"
          max="99"
          inputmode="numeric"
          :aria-invalid="!!fieldErrors.maxGiftOptions"
          :aria-describedby="fieldErrors.maxGiftOptions ? `${fieldIds.maxOptions}-error` : undefined"
        >
        <p class="hint">
          {{ translate('settings.maxGiftOptionsHint') }}
        </p>
        <FieldError
          :id="`${fieldIds.maxOptions}-error`"
          :message="fieldErrors.maxGiftOptions"
        />
      </div>
      <ProfileDetailsFields
        class="sm:col-span-2"
        :values="details"
        :errors="fieldErrors"
      />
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
          :disabled="isSaving"
        >
          {{ translate('settings.saveProfile') }}
        </button>
      </div>
    </form>
  </section>
</template>
