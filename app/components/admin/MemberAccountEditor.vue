<script setup lang="ts">
import type { AdminAccountView } from '#shared/contracts/admin'
import { useI18n } from '~/composables/i18n'
import { useMemberAccountForm } from '~/composables/member-account-form'

/** Every field of a member account (v-model: the account as saved by the server). */
const member = defineModel<AdminAccountView>({ required: true })
const { translate } = useI18n()
const { account, details, passwordDecision, willHaveEmail, errors, isSaving, saveMemberAccount, changeMemberAvatar } = useMemberAccountForm(member)
const { fieldErrors, formError } = errors
const fieldIds = { name: useId(), nickname: useId(), locale: useId(), notes: useId() }
</script>

<template>
  <section class="card grid gap-3 sm:gap-5">
    <AvatarEditor
      :name="member.name || member.username"
      :current-url="member.avatarUrl"
      confirm
      @change="changeMemberAvatar"
    />
    <form
      method="post"
      class="grid gap-3 sm:grid-cols-2 sm:gap-4"
      novalidate
      @submit.prevent="saveMemberAccount"
    >
      <NameFields
        v-model:given-names="account.givenNames"
        v-model:family-names="account.familyNames"
        :errors="fieldErrors"
      />
      <div>
        <label
          :for="fieldIds.nickname"
          class="label"
        >{{ translate('settings.nickname') }}<RequiredMark :is-required="false" /></label>
        <input
          :id="fieldIds.nickname"
          v-model="account.nickname"
          class="input"
          maxlength="40"
        >
      </div>
      <p class="text-sm text-muted sm:col-span-2">
        {{ member.username }} — {{ translate('admin.userEdit.usernameFixed') }}
      </p>
      <div>
        <label
          :for="fieldIds.locale"
          class="label"
        >{{ translate('admin.userEdit.locale') }}<RequiredMark :is-required="false" /></label>
        <LocaleSelect
          :id="fieldIds.locale"
          v-model="account.locale"
        />
      </div>
      <MemberCredentialsFields
        v-model:decision="passwordDecision"
        :values="account"
        :username="member.username"
        :will-have-email="willHaveEmail"
        :field-errors="fieldErrors"
      />
      <ProfileDetailsFields
        class="sm:col-span-2"
        :values="details"
        :errors="fieldErrors"
      />
      <div class="sm:col-span-2">
        <label
          :for="fieldIds.notes"
          class="label"
        >{{ translate('admin.userEdit.notes') }}<RequiredMark :is-required="false" /></label>
        <textarea
          :id="fieldIds.notes"
          v-model="account.adminNotes"
          class="input"
          maxlength="1000"
        />
        <p class="hint">
          {{ translate('admin.userEdit.notesHint') }}
        </p>
      </div>
      <p
        v-if="member.blockReason"
        class="text-sm text-bad sm:col-span-2"
      >
        {{ translate('admin.userEdit.blockedReason', { reason: member.blockReason }) }}
      </p>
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
          {{ translate('common.saveChanges') }}
        </button>
      </div>
    </form>
  </section>
</template>
