<script setup lang="ts">
import { faEye, faEyeSlash } from '@fortawesome/free-solid-svg-icons'
import { PASSWORD_MAX_LENGTH } from '#shared/password/characters'
import type { PasswordDecision } from '#shared/password/evaluation-types'
import { collectUserInputs } from '#shared/password/user-inputs'
import { useI18n } from '~/composables/i18n'

/**
 * Password input with show/hide. With `showRules` (a NEW password) it adds the requirements checklist and the
 * live strength bar and exposes the browser's verdict as `v-model:decision`; the server always evaluates again.
 */
const password = defineModel<string>({ default: '' })
const decision = defineModel<PasswordDecision | null>('decision', { default: null })
const props = withDefaults(defineProps<{
  id: string
  label?: string
  autocomplete?: string
  showRules?: boolean
  /** Personal data the heuristics treat as guessable (never shown) */
  username?: string | null
  name?: string | null
  email?: string | null
  /** The admin's own password: rules and strength are only warnings */
  admin?: boolean
  error?: string | null
  /** Marks the label with the asterisk (every password field of a form is required unless `optional`) */
  required?: boolean
  optional?: boolean
}>(), { label: undefined, autocomplete: 'current-password', showRules: false, username: null, name: null, email: null, admin: false, error: null, required: true, optional: false })
const { translate } = useI18n()
const isVisible = ref(false)
const hintId = computed(() => `${props.id}-hint`)
const userInputs = computed(() => collectUserInputs(props.username, props.email, props.name))
const characterCount = computed(() => Array.from(password.value).length)
const isTooLong = computed(() => characterCount.value > PASSWORD_MAX_LENGTH)
const isInvalid = computed(() => !!props.error || isTooLong.value || (props.showRules && !props.admin && decision.value === 'reject'))
/** The standard field names browsers expect for a password and a new one */
const fieldName = computed(() => (props.autocomplete === 'new-password' ? 'new-password' : 'password'))

function updateDecision(verdict: PasswordDecision | null): void {
  decision.value = verdict
}
</script>

<template>
  <div>
    <label
      :for="props.id"
      class="label"
    >{{ props.label ?? translate('password.label') }}<RequiredMark :is-required="props.required && !props.optional" /></label>
    <div class="relative">
      <input
        :id="props.id"
        v-model="password"
        :type="isVisible ? 'text' : 'password'"
        :name="fieldName"
        data-raw
        class="input pr-12"
        :autocomplete="props.autocomplete"
        autocapitalize="off"
        spellcheck="false"
        maxlength="1024"
        :aria-invalid="isInvalid"
        :aria-required="props.required && !props.optional ? 'true' : undefined"
        :aria-describedby="hintId"
      >
      <button
        type="button"
        class="absolute inset-y-0 right-1 my-auto grid size-10 place-items-center rounded-full hover:bg-surface"
        :aria-label="isVisible ? translate('password.hide') : translate('password.show')"
        :aria-pressed="isVisible"
        @click="isVisible = !isVisible"
      >
        <FaIcon
          :icon="isVisible ? faEyeSlash : faEye"
          class="text-lg text-muted"
        />
      </button>
    </div>
    <div :id="hintId">
      <p
        v-if="props.error"
        class="field-error"
      >
        {{ props.error }}
      </p>
      <PasswordMeter
        v-if="props.showRules"
        :password="password"
        :email="props.email"
        :user-inputs="userInputs"
        :admin="props.admin"
        @decision="updateDecision"
      />
      <p
        v-else-if="isTooLong"
        class="field-error"
      >
        {{ translate('password.rule.max_length', { max: PASSWORD_MAX_LENGTH, length: characterCount }) }}
      </p>
    </div>
  </div>
</template>
