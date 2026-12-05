<script setup lang="ts">
import { readFieldMode } from '#shared/domain/gift-fields'
import { useCategories } from '~/composables/categories'
import { useGiftForm } from '~/composables/gift-form'
import { useI18n } from '~/composables/i18n'
import { useSiteSettings } from '~/composables/site-settings'
import { buildGiftEditLocks, describeGiftEditLocks, listFixedOnceSaved } from '~/utils/gift-edit-locks'

/** The page-wide dialog to edit a gift (16.14.0: new gifts are asked for step by step: GiftRequestModal). */
const { translate } = useI18n()
const { loadCategories } = useCategories()
const { dialog, values, photos, isSaving, editedGift, isAdminEdit, errors, recommendationPrompt, resetGiftForm, chooseGiftKind, submitGiftForm, closeGiftEditor } = useGiftForm()
const { fieldErrors, formError } = errors
const formId = useId()
/** A new key gives the photo picker a fresh state every time the dialog opens */
const pickerKey = ref(0)

watch(() => dialog.value.isOpen, (isOpen) => {
  if (!isOpen || !editedGift.value) return
  resetGiftForm()
  pickerKey.value++
  void loadCategories().catch(() => undefined)
})
const settings = useSiteSettings()
const photoMode = computed(() => readFieldMode(settings.value.giftFieldModes, 'item', 'photo'))
/** What the admin's rules lock now: fields fixed since it was saved, and those locked once somebody took it */
const locks = computed(() => (isAdminEdit.value ? {} : buildGiftEditLocks(settings.value, editedGift.value)))
const lockReasons = computed(() => (isAdminEdit.value ? { isFixed: false, isClaimed: false } : describeGiftEditLocks(settings.value, editedGift.value)))
/** While creating: what will not change once saved (the person decides it now) */
const fixedOnceSaved = computed(() => (editedGift.value ? [] : listFixedOnceSaved(settings.value, values.kind)))
/** "Add an option" of a group: the options are of the first one's kind (groups hold gifts), never money */
const groupKindHint = computed(() => (!editedGift.value && dialog.value.presetGroup
  ? translate('giftForm.kindOptionLocked', { kind: translate(values.kind === 'giftcard' ? 'giftForm.kindOptionGiftcard' : 'giftForm.kindOptionItem') })
  : null))
</script>

<template>
  <BaseModal
    :open="dialog.isOpen && (!!editedGift || isAdminEdit)"
    :title="editedGift ? translate('giftForm.titleEdit') : translate('giftForm.titleCreate')"
    size="lg"
    @close="closeGiftEditor"
  >
    <form
      :id="formId"
      method="post"
      class="grid gap-4 md:grid-cols-2"
      novalidate
      @submit.prevent="submitGiftForm"
    >
      <GiftKindPicker
        :model-value="values.kind"
        :is-locked="!!editedGift || !!groupKindHint"
        :locked-hint="groupKindHint"
        @update:model-value="chooseGiftKind"
      />
      <p
        v-if="isAdminEdit"
        class="glass-soft border-berry-400/40 bg-berry-500/10 p-3 text-sm font-semibold md:col-span-2"
        role="note"
      >
        {{ translate('admin.gifts.editNote') }}
      </p>
      <GiftLockNotes
        :is-claimed="lockReasons.isClaimed"
        :is-fixed="lockReasons.isFixed"
        :fixed-once-saved="fixedOnceSaved"
        :kind="values.kind"
      />
      <GiftPhotoSet
        v-if="values.kind === 'item' && photoMode !== 'off' && !locks.photos"
        :key="pickerKey"
        v-model="photos"
        class="md:col-span-2"
        :initial-file="dialog.initialPhoto"
        :required="photoMode === 'required'"
        :recommended="photoMode === 'recommended'"
        :error="fieldErrors.photo ?? null"
      />
      <LockedPhotoStrip
        v-else-if="values.kind === 'item' && photoMode !== 'off' && photos.length"
        class="md:col-span-2"
        :slots="photos"
      />
      <GiftFormFields
        :values="values"
        :errors="fieldErrors"
        :saved-quantity="editedGift?.units.quantity ?? null"
        :locks="locks"
      />
      <GiftGroupingFields
        v-if="values.kind === 'item' && !isAdminEdit"
        :values="values"
        :errors="fieldErrors"
        :disabled="locks.group"
        :saved-group-id="editedGift?.group?.id ?? null"
      />
      <NoGuaranteeCheck
        v-if="!editedGift"
        v-model="values.acknowledgedNoGuarantee"
        :error="fieldErrors.acknowledgedNoGuarantee"
      />
      <p
        v-if="formError"
        class="field-error md:col-span-2"
        role="alert"
      >
        {{ formError }}
      </p>
      <RequiredLegend class="col-span-full" />
    </form>
    <RecommendedFieldsModal
      :fields="recommendationPrompt?.fields ?? null"
      @answer="keep => recommendationPrompt?.answer(keep)"
    />
    <template #footer>
      <button
        type="button"
        class="btn btn-ghost"
        @click="closeGiftEditor"
      >
        {{ translate('common.cancel') }}
      </button>
      <button
        type="submit"
        :form="formId"
        class="btn btn-primary"
        :disabled="isSaving"
      >
        <span
          v-if="isSaving"
          class="spinner"
        />{{ editedGift ? translate('giftForm.submitEdit') : translate('giftForm.submitCreate') }}
      </button>
    </template>
  </BaseModal>
</template>
