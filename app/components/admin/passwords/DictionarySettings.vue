<script setup lang="ts">
import type { CustomDictionaryStatus, DictionaryStatus } from '#shared/contracts/password'
import type { DictionarySettings } from '#shared/password/policy'
import { useI18n } from '~/composables/i18n'
import { formatByteSize } from '~/utils/quantity-format'

/**
 * Blocking password lists: master switch, Have I Been Pwned (on by default), the 1M most common passwords (off: the
 * browser has to download it) and the admin's own list (off; it can only be switched on once a list is uploaded).
 */
const props = defineProps<{
  dictionaries: DictionarySettings
  builtIn: DictionaryStatus
  custom: CustomDictionaryStatus
  isBusy: boolean
}>()
const emit = defineEmits<{ upload: [file: File], remove: [] }>()
const { translate, localeProfile } = useI18n()
const form = toRef(props, 'dictionaries')
const isOff = computed(() => !form.value.enabled)

watch(() => props.custom.available, (isAvailable) => {
  if (!isAvailable) form.value.custom = false
})
</script>

<template>
  <section class="grid gap-2">
    <h3 class="font-bold">
      {{ translate('admin.passwords.dictionariesTitle') }}
    </h3>
    <SettingSwitch
      v-model="form.enabled"
      :label="translate('admin.passwords.dictionariesEnabled')"
      :hint="translate('admin.passwords.dictionariesEnabledHint')"
    />
    <div
      class="ml-2 grid gap-2 sm:ml-4"
      :class="{ 'opacity-55': isOff }"
    >
      <SettingSwitch
        v-model="form.pwned"
        :label="translate('admin.passwords.pwned')"
        :hint="translate('admin.passwords.pwnedHint')"
        :disabled="isOff"
      />
      <SettingSwitch
        v-model="form.topList"
        :label="translate('admin.passwords.topList')"
        :hint="builtIn.available ? translate('admin.passwords.topListHint', { size: formatByteSize(builtIn.bytes, localeProfile.decimalSeparator) }) : translate('admin.passwords.topListMissing')"
        :disabled="isOff || !builtIn.available"
      />
      <SettingSwitch
        v-model="form.custom"
        :label="translate('admin.passwords.customDictionary')"
        :hint="custom.available ? translate('admin.passwords.customHint') : translate('admin.passwords.customUploadFirst')"
        :disabled="isOff || !custom.available"
      />
      <CustomDictionaryCard
        :dictionary="custom"
        :is-busy="isBusy"
        @upload="file => emit('upload', file)"
        @remove="emit('remove')"
      />
    </div>
  </section>
</template>
