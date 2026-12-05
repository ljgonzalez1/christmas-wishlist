<script setup lang="ts">
import type { ExtraGift } from '#shared/contracts/spending'
import { useExtraGiftForm } from '~/composables/extra-gift-form'
import { useI18n } from '~/composables/i18n'

/** Create/edit an extra gift (for someone who is not in the app). */
const props = defineProps<{ open: boolean, extraGift: ExtraGift | null }>()
const emit = defineEmits<{ close: [], saved: [] }>()
const { translate } = useI18n()
const formId = useId()
/** A new key gives the photo picker a fresh state every time the dialog opens */
const pickerKey = ref(0)
const { values, photo, isSaving, errors, resetExtraGiftForm, submitExtraGiftForm } = useExtraGiftForm(toRef(props, 'extraGift'), () => {
  emit('saved')
  emit('close')
})
const { fieldErrors, formError } = errors

watch(() => props.open, (isOpen) => {
  if (!isOpen) return
  resetExtraGiftForm()
  pickerKey.value++
})
</script>

<template>
  <BaseModal
    :open="open"
    :title="extraGift ? translate('extras.modalEdit') : translate('extras.modalCreate')"
    size="lg"
    @close="emit('close')"
  >
    <p class="mb-3 text-muted">
      {{ translate('extras.modalLead') }}
    </p>
    <form
      :id="formId"
      method="post"
      class="grid gap-3 md:grid-cols-2 md:gap-4"
      novalidate
      @submit.prevent="submitExtraGiftForm"
    >
      <ExtraGiftFields
        :values="values"
        :field-errors="fieldErrors"
      />
      <div class="md:col-span-2">
        <ImagePicker
          :key="pickerKey"
          v-model="photo"
          :preview-url="extraGift?.photoUrl ?? null"
          :label="translate('extras.photo')"
          :error="fieldErrors.photo"
        />
      </div>
      <p
        v-if="formError"
        class="field-error md:col-span-2"
        role="alert"
      >
        {{ formError }}
      </p>
      <RequiredLegend class="col-span-full" />
    </form>
    <template #footer>
      <button
        type="button"
        class="btn btn-ghost"
        @click="emit('close')"
      >
        {{ translate('common.cancel') }}
      </button>
      <button
        type="submit"
        class="btn btn-primary"
        :form="formId"
        :disabled="isSaving"
      >
        {{ isSaving ? translate('common.processing') : translate('common.save') }}
      </button>
    </template>
  </BaseModal>
</template>
