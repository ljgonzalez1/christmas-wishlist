<script setup lang="ts">
import type { KeyName } from '#shared/contracts/infrastructure'
import type { EditableKey } from '~/composables/setup-values'
import { generateRandomKey } from '~/composables/setup-values'
import type { SetupWizard } from '~/composables/setup-wizard'
import { useI18n } from '~/composables/i18n'

/**
 * The generated keys, kept in the "keys" volume: the site's own ones may be replaced now (typed or generated
 * again); the database and storage ones are changed in their steps. Nothing is shown until asked.
 */
const props = defineProps<{ wizard: SetupWizard, errors: Record<string, string> }>()
const keys = toRef(props.wizard.values, 'keys')
const { translate } = useI18n()
const visible = reactive(new Set<KeyName>())
const copied = ref<KeyName | null>(null)
const baseId = useId()

function isEditable(name: KeyName): name is EditableKey {
  return name in keys.value
}

function readValue(name: KeyName): string {
  if (isEditable(name)) return keys.value[name]
  const stored = props.wizard.keyEntries.value.find(entry => entry.name === name)
  return stored?.value ?? ''
}

function toggleVisibility(name: KeyName): void {
  if (visible.has(name)) visible.delete(name)
  else visible.add(name)
}

async function copyValue(name: KeyName): Promise<void> {
  await navigator.clipboard.writeText(readValue(name))
  copied.value = name
}
</script>

<template>
  <ul class="grid gap-3">
    <li
      v-for="entry in wizard.keyEntries.value"
      :key="entry.name"
      class="glass-soft grid gap-2 p-3"
    >
      <label
        :for="`${baseId}-${entry.name}`"
        class="label mb-0"
      >{{ translate(`setup.key_${entry.name}`) }}<RequiredMark :is-required="true" /></label>
      <input
        v-if="isEditable(entry.name) && !entry.isFromEnvironment"
        :id="`${baseId}-${entry.name}`"
        v-model.trim="keys[entry.name]"
        class="input font-mono text-sm"
        :type="visible.has(entry.name) ? 'text' : 'password'"
        data-raw
        autocomplete="off"
        spellcheck="false"
        :aria-invalid="!!errors[entry.name]"
        :aria-describedby="`${baseId}-${entry.name}-error`"
      >
      <input
        v-else
        :id="`${baseId}-${entry.name}`"
        class="input font-mono text-sm"
        :type="visible.has(entry.name) ? 'text' : 'password'"
        data-raw
        :value="readValue(entry.name)"
        readonly
        :aria-describedby="`${baseId}-${entry.name}-note`"
      >
      <p
        v-if="!isEditable(entry.name) || entry.isFromEnvironment"
        :id="`${baseId}-${entry.name}-note`"
        class="hint"
      >
        {{ entry.isFromEnvironment ? translate('setup.keyFromEnv') : translate('setup.keyReadOnly') }}
      </p>
      <FieldError
        :id="`${baseId}-${entry.name}-error`"
        :message="errors[entry.name]"
      />
      <div class="flex flex-wrap gap-2">
        <button
          type="button"
          class="btn btn-ghost btn-sm"
          :aria-pressed="visible.has(entry.name)"
          @click="toggleVisibility(entry.name)"
        >
          {{ visible.has(entry.name) ? translate('setup.keyHide') : translate('setup.keyShow') }}
        </button>
        <button
          type="button"
          class="btn btn-ghost btn-sm"
          @click="copyValue(entry.name)"
        >
          {{ copied === entry.name ? translate('setup.keyCopied') : translate('setup.keyCopy') }}
        </button>
        <button
          v-if="isEditable(entry.name) && !entry.isFromEnvironment"
          type="button"
          class="btn btn-ghost btn-sm"
          @click="keys[entry.name] = generateRandomKey()"
        >
          {{ translate('setup.keyRegenerate') }}
        </button>
      </div>
    </li>
  </ul>
</template>
