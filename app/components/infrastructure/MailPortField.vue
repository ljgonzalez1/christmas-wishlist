<script setup lang="ts">
import type { SmtpSecurity } from '#shared/contracts/admin'
import { useI18n } from '~/composables/i18n'
import type { PortOption } from '~/utils/mail-presets'

/** The provider's ports with their security, or any other port typed by hand. Choosing one sets its security. */
const port = defineModel<number>({ required: true })
const security = defineModel<SmtpSecurity>('security', { required: true })
const props = defineProps<{ options: PortOption[], error?: string }>()
const { translate } = useI18n()
const ids = { select: useId(), other: useId(), error: useId() }
const OTHER_PORT = 0
const chosenPort = ref(props.options.some(option => option.port === port.value) ? port.value : OTHER_PORT)

watch(() => props.options, (options: PortOption[]) => {
  chosenPort.value = options.some(option => option.port === port.value) ? port.value : OTHER_PORT
})

function applyPort(): void {
  const option = props.options.find(candidate => candidate.port === chosenPort.value)
  if (!option) return
  port.value = option.port
  security.value = option.security
}
</script>

<template>
  <div>
    <label
      :for="ids.select"
      class="label"
    >{{ translate('admin.mail.port') }}<RequiredMark :is-required="true" /></label>
    <select
      :id="ids.select"
      v-model.number="chosenPort"
      class="input"
      @change="applyPort"
    >
      <option
        v-for="portOption in options"
        :key="portOption.port"
        :value="portOption.port"
      >
        {{ portOption.port }} · {{ translate(`setup.security_${portOption.security}`) }}
      </option>
      <option :value="OTHER_PORT">
        {{ translate('setup.portOther') }}
      </option>
    </select>
    <template v-if="chosenPort === OTHER_PORT">
      <label
        :for="ids.other"
        class="sr-only"
      >{{ translate('setup.portOther') }}</label>
      <input
        :id="ids.other"
        v-model.number="port"
        class="input mt-2 font-mono"
        type="number"
        inputmode="numeric"
        min="1"
        max="65535"
        :aria-invalid="!!error"
        :aria-describedby="ids.error"
      >
    </template>
    <FieldError
      :id="ids.error"
      :message="error"
    />
  </div>
</template>
