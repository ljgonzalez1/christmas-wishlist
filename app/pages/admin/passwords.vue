<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import { usePasswordPolicyEditor } from '~/composables/password-policy-editor'

/**
 * The members' password policy: rules as quantities and switches (with what members will read), the strength bar
 * (heuristics, λ, lowest accepted category) and the blocking lists, with a tester for the draft.
 */
definePageMeta({ layout: 'admin' })
const { translate } = useI18n()
useHead(() => ({ title: translate('admin.passwords.title') }))
const { policyView, draft, isBusy, isDirty, draftError, contradictions, savePolicyDraft, resetPolicyToDefaults, uploadCustomDictionary, removeCustomDictionary } = await usePasswordPolicyEditor()
</script>

<template>
  <div class="grid gap-3 sm:gap-5">
    <PageHeader
      :title="translate('admin.passwords.title')"
      :lead="translate('admin.passwords.lead')"
    />
    <template v-if="policyView && draft">
      <form
        method="post"
        class="card grid gap-3 sm:gap-5"
        novalidate
        @submit.prevent="savePolicyDraft"
      >
        <h2 class="section-title">
          {{ translate('admin.passwords.policyTitle') }}
        </h2>
        <p class="text-sm text-muted">
          {{ policyView.stored ? translate('admin.passwords.sourceDb') : translate('admin.passwords.sourceEnv') }}
        </p>
        <PasswordRulesEditor :rules="draft.rules" />
        <PolicyStrengthFields
          :strength="draft.strength"
          :env-lambda="policyView.envDefaults.strength.lambda"
        />
        <DictionarySettings
          :dictionaries="draft.dictionaries"
          :built-in="policyView.builtInDictionary"
          :custom="policyView.customDictionary"
          :is-busy="isBusy"
          @upload="uploadCustomDictionary"
          @remove="removeCustomDictionary"
        />
        <p
          v-if="draftError"
          class="field-error"
          role="alert"
        >
          {{ draftError }}
        </p>
        <div class="actions sticky bottom-[calc(env(safe-area-inset-bottom)+0.5rem)] z-10 rounded-2xl bg-surface-strong/90 p-2 shadow-lg backdrop-blur-md portrait-phone:bottom-[calc(4rem+env(safe-area-inset-bottom))]">
          <button
            type="submit"
            class="btn btn-primary"
            :disabled="isBusy || !isDirty || contradictions.length > 0"
          >
            <span
              v-if="isBusy"
              class="spinner"
            />{{ translate('admin.passwords.save') }}
          </button>
          <button
            type="button"
            class="btn btn-ghost"
            :disabled="isBusy || !policyView.stored"
            @click="resetPolicyToDefaults"
          >
            {{ translate('admin.passwords.reset') }}
          </button>
        </div>
      </form>
      <PasswordTester :policy="draft" />
    </template>
  </div>
</template>
