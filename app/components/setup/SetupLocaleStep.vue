<script setup lang="ts">
import { getLocaleProfile } from '#shared/i18n/locale-profiles'
import type { SetupWizard } from '~/composables/setup-wizard'
import { useI18n } from '~/composables/i18n'
import { useLocaleState } from '~/composables/locale-state'

/**
 * The first screen: the region that fixes the structure of every profile (sizes, measures, address and phone format).
 * It starts as the device's and the rest of the setup follows its language; once installed only the values can
 * change, not the structure.
 */
const props = defineProps<{ wizard: SetupWizard, errors: Record<string, string> }>()
const locale = toRef(props.wizard.values, 'locale')
const { translate } = useI18n()
const uiLocale = useLocaleState()
const fieldId = useId()
const profile = computed(() => getLocaleProfile(locale.value.structureLocale))
const sizeExample = computed(() => [...profile.value.sizes.shirt.slice(0, 2), ...profile.value.sizes.pants.slice(0, 1), ...profile.value.sizes.shoes.slice(0, 1)].join(', '))

watch(() => locale.value.structureLocale, (code) => {
  locale.value.defaultLocale = code
  locale.value.defaultLanguage = getLocaleProfile(code).language
  // The next screens speak the chosen region's language (only this tab: nothing is stored until the end)
  uiLocale.value = code
})
</script>

<template>
  <div class="grid gap-3">
    <div>
      <label
        :for="fieldId"
        class="label"
      >{{ translate('setup.structureLocale') }}<RequiredMark :is-required="true" /></label>
      <LocaleSelect
        :id="fieldId"
        v-model="locale.structureLocale"
        :allow-auto="false"
      />
      <p class="hint">
        {{ translate('setup.detected') }}: {{ getLocaleProfile(wizard.detectedLocale.value).nativeName }}
      </p>
    </div>
    <p class="glass-soft p-3 text-sm">
      {{ translate('setup.structureExample', { sizes: sizeExample, phone: profile.phoneExample }) }}
    </p>
    <p
      class="glass-soft border-warn/40 bg-warn/10 p-3 text-sm font-semibold"
      role="note"
    >
      {{ translate('setup.structureWarning') }}
    </p>
  </div>
</template>
