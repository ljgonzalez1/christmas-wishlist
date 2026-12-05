<script setup lang="ts">
import { faArrowLeft, faArrowRight, faStar, faXmark } from '@fortawesome/free-solid-svg-icons'
import { MAX_GIFT_PHOTOS } from '#shared/constants/limits'
import { useGiftPhotoEditing } from '~/composables/gift-photo-editing'
import { useI18n } from '~/composables/i18n'
import type { ImageUpload } from '~/services/api/multipart-body'
import type { PhotoSlot } from '~/utils/gift-photo-plan'

/**
 * An item's photos in the gift form, the main one first (the one the lists show): add another (camera, file, drop,
 * paste — each through the editor), make one the main photo, move it, edit it (16.13.0: any of them, saved ones too:
 * crop, turn, mirror, draw) or remove it. Nothing is uploaded until the form is saved; new photos show their local
 * preview meanwhile. Offline or in maintenance photos cannot be added or edited.
 */
const slots = defineModel<PhotoSlot[]>({ required: true })
const props = withDefaults(defineProps<{
  initialFile?: File | null
  required?: boolean
  recommended?: boolean
  error?: string | null
  /** 16.14.0: the previews outlive this picker (the step-by-step request shows them on later screens and frees them) */
  keepPreviews?: boolean
}>(), {
  initialFile: null, required: false, recommended: false, error: null, keepPreviews: false,
})
const { translate } = useI18n()
const pending = ref<ImageUpload | null>(null)
/** A new key gives the picker a fresh state after each photo */
const pickerKey = ref(0)
let nextKey = 0
const ownPreviews = new Set<string>()
const isFull = computed(() => slots.value.length >= MAX_GIFT_PHOTOS)
const editing = useGiftPhotoEditing(slots, url => ownPreviews.add(url), () => `new-${nextKey++}`)
const { isReadOnly, editedFile, openingKey, openError } = editing

watch(pending, (upload) => {
  if (!upload) return
  const url = URL.createObjectURL(upload.file)
  ownPreviews.add(url)
  slots.value = [...slots.value, { key: `new-${nextKey++}`, savedId: null, url, upload }]
  pending.value = null
  pickerKey.value++
})
onBeforeUnmount(() => {
  if (props.keepPreviews) return
  for (const url of ownPreviews) URL.revokeObjectURL(url)
})

function movePhoto(from: number, to: number): void {
  const next = [...slots.value]
  const [moved] = next.splice(from, 1)
  if (!moved) return
  next.splice(to, 0, moved)
  slots.value = next
}

function removePhoto(position: number): void {
  slots.value = slots.value.filter((_, index) => index !== position)
}
</script>

<template>
  <fieldset class="grid gap-2">
    <legend class="label">
      {{ translate('giftForm.photos') }}<RequiredMark
        :is-required="props.required"
        :is-recommended="props.recommended"
      />
    </legend>
    <p class="hint">
      {{ translate('giftForm.photosHint') }}
    </p>
    <ul
      v-if="slots.length"
      class="grid grid-cols-3 gap-2 sm:grid-cols-4"
    >
      <li
        v-for="(slot, position) in slots"
        :key="slot.key"
        class="relative aspect-square overflow-hidden rounded-xl border-2 bg-surface-soft"
        :class="position === 0 ? 'border-berry-600' : 'border-transparent'"
      >
        <GiftPhoto
          v-if="slot.savedId"
          :url="slot.url"
          name=""
          decorative
          class="size-full"
        />
        <img
          v-else
          :src="slot.url"
          alt=""
          class="size-full object-cover"
        >
        <span
          v-if="position === 0"
          class="chip absolute left-1 top-1 border-berry-400/50 bg-surface/90 text-xs font-bold"
        >{{ translate('giftForm.photoMain') }}</span>
        <div class="absolute inset-x-0 bottom-0 flex justify-between gap-0.5 bg-night/55 p-0.5 text-white">
          <button
            v-if="position > 0"
            type="button"
            class="grid size-8 place-items-center rounded-lg hover:bg-white/20"
            :aria-label="translate('giftForm.photoMoveBefore', { index: position + 1 })"
            @click="movePhoto(position, position - 1)"
          >
            <FaIcon :icon="faArrowLeft" />
          </button>
          <button
            v-if="position > 0"
            type="button"
            class="grid size-8 place-items-center rounded-lg hover:bg-white/20"
            :title="translate('giftForm.photoMakeMain')"
            :aria-label="translate('giftForm.photoMakeMain')"
            @click="movePhoto(position, 0)"
          >
            <FaIcon :icon="faStar" />
          </button>
          <button
            v-if="position < slots.length - 1"
            type="button"
            class="grid size-8 place-items-center rounded-lg hover:bg-white/20"
            :aria-label="translate('giftForm.photoMoveAfter', { index: position + 1 })"
            @click="movePhoto(position, position + 1)"
          >
            <FaIcon :icon="faArrowRight" />
          </button>
          <button
            type="button"
            class="ml-auto grid size-8 place-items-center rounded-lg hover:bg-white/20 disabled:opacity-50"
            :title="translate('crop.edit', { index: position + 1 })"
            :aria-label="translate('crop.edit', { index: position + 1 })"
            :disabled="isReadOnly || openingKey !== null"
            @click="editing.startEditing(slot.key)"
          >
            <span
              v-if="openingKey === slot.key"
              class="spinner"
              aria-hidden="true"
            /><span
              v-else
              aria-hidden="true"
            >✏️</span>
          </button>
          <button
            type="button"
            class="grid size-8 place-items-center rounded-lg hover:bg-white/20"
            :aria-label="translate('giftForm.photoRemove', { index: position + 1 })"
            @click="removePhoto(position)"
          >
            <FaIcon :icon="faXmark" />
          </button>
        </div>
      </li>
    </ul>
    <p
      v-if="openError"
      class="field-error"
      role="alert"
    >
      {{ openError }}
    </p>
    <p
      v-if="isReadOnly"
      class="hint"
    >
      {{ translate('crop.readOnly') }}
    </p>
    <ImagePicker
      v-else-if="!isFull"
      :key="pickerKey"
      v-model="pending"
      :initial-file="slots.length ? null : props.initialFile"
      :required="props.required && !slots.length"
      :label="slots.length ? translate('giftForm.photoAdd') : translate('giftForm.photo')"
      :error="props.error"
    />
    <p
      v-else
      class="hint"
    >
      {{ translate('giftForm.photosFull') }}
    </p>
    <ClientOnly>
      <BaseModal
        :open="!!editedFile"
        :title="translate('crop.title')"
        size="lg"
        @close="editing.stopEditing()"
      >
        <PhotoEditor
          :source="editedFile"
          :allow-retake="false"
          @save="editing.acceptEdit"
          @cancel="editing.stopEditing()"
        />
      </BaseModal>
    </ClientOnly>
  </fieldset>
</template>
