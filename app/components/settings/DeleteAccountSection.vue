<script setup lang="ts">
import { useAccountDeletion } from '~/composables/account-deletion'
import { useI18n } from '~/composables/i18n'

const { translate } = useI18n()
const { password, confirmationWord, errors, deleteOwnAccount } = useAccountDeletion()
const { fieldErrors, formError } = errors
const fieldIds = { password: useId(), word: useId() }
</script>

<template>
  <section class="card grid gap-3 border-bad/30 sm:gap-4">
    <h2 class="section-title text-bad">
      {{ translate('settings.deleteTitle') }}
    </h2>
    <p class="text-muted">
      {{ translate('settings.deleteLead') }}
    </p>
    <form
      method="post"
      class="grid gap-3 sm:grid-cols-2 sm:gap-4"
      novalidate
      @submit.prevent="deleteOwnAccount"
    >
      <PasswordField
        :id="fieldIds.password"
        v-model="password"
        :label="translate('settings.deletePassword')"
        :error="fieldErrors.password"
      />
      <div>
        <label
          :for="fieldIds.word"
          class="label"
        >{{ translate('settings.deleteWord', { word: translate('settings.deleteWordValue') }) }}<RequiredMark :is-required="true" /></label>
        <input
          :id="fieldIds.word"
          v-model="confirmationWord"
          class="input"
          autocomplete="off"
          autocapitalize="characters"
          :aria-invalid="!!fieldErrors.confirm"
          :aria-describedby="fieldErrors.confirm ? `${fieldIds.word}-error` : undefined"
        >
        <FieldError
          :id="`${fieldIds.word}-error`"
          :message="fieldErrors.confirm"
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
          class="btn btn-danger"
          :disabled="!password || !confirmationWord"
        >
          {{ translate('settings.deleteButton') }}
        </button>
      </div>
    </form>
  </section>
</template>
