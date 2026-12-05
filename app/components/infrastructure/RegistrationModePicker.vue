<script setup lang="ts">
import { REGISTRATION_MODES, type RegistrationMode } from '#shared/contracts/infrastructure'
import { useI18n } from '~/composables/i18n'

/** Open, on request (approval) or administration only: one choice, explained. */
const mode = defineModel<RegistrationMode>({ required: true })
const { translate } = useI18n()
const legendId = useId()
</script>

<template>
  <fieldset
    :aria-labelledby="legendId"
  >
    <legend
      :id="legendId"
      class="label"
    >
      {{ translate('setup.registrationMode') }}
    </legend>
    <div class="grid gap-2">
      <label
        v-for="option in REGISTRATION_MODES"
        :key="option"
        class="flex cursor-pointer gap-3 rounded-2xl border-2 p-3 transition-colors has-[:checked]:border-berry-600 has-[:checked]:bg-berry-500/10"
      >
        <input
          v-model="mode"
          type="radio"
          :value="option"
          class="mt-1 size-5 shrink-0 accent-berry-600"
        >
        <span>
          <span class="block font-bold">{{ translate(`setup.modes.${option}.title`) }}</span>
          <span class="hint block">{{ translate(`setup.modes.${option}.hint`) }}</span>
        </span>
      </label>
    </div>
  </fieldset>
</template>
