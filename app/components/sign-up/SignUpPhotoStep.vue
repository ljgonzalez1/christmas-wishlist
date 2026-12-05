<script setup lang="ts">
import { joinPersonNames } from '#shared/text/person-names'
import type { SignUpDraft } from '~/composables/sign-up-draft'
import { useI18n } from '~/composables/i18n'
import type { ImageUpload } from '~/services/api/multipart-body'

/**
 * The profile photo, chosen or taken (front camera on phones). First a notice: the site will ask for the camera,
 * the photo library or the files, depending on the device. Always optional: "Continue without a photo" keeps the
 * default picture, which the server stores as the account's avatar.
 */
const props = defineProps<{ draft: SignUpDraft, email: string, focusOnMount: boolean }>()
const emit = defineEmits<{ continue: [], back: [] }>()
const { translate } = useI18n()
const avatar = props.draft.avatar
const errors = computed(() => props.draft.listVisibleErrors('photo'))
const isNoticeAccepted = ref(avatar.value !== null)
const isTouchDevice = ref(false)
const previewUrl = ref<string | null>(null)
const errorId = useId()
const displayName = computed(() => joinPersonNames(props.draft.identity.givenNames, props.draft.identity.familyNames) || props.email)

function showPreview(upload: ImageUpload | null): void {
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
  previewUrl.value = upload ? URL.createObjectURL(upload.file) : null
}

function updateAvatar(upload: ImageUpload | null): void {
  avatar.value = upload
}

onMounted(() => {
  isTouchDevice.value = window.matchMedia('(pointer: coarse)').matches
  showPreview(avatar.value)
})
onBeforeUnmount(() => showPreview(null))
</script>

<template>
  <FlowStepFrame
    :title="translate('auth.flow.photo.title')"
    :lead="translate('auth.flow.photo.lead')"
    :can-continue="draft.isStepValid('photo')"
    :continue-label="avatar ? '' : translate('auth.flow.photoSkip')"
    :focus-on-mount="focusOnMount"
    @continue="emit('continue')"
    @back="emit('back')"
    @blocked="draft.revealStepErrors('photo')"
  >
    <div
      v-if="!isNoticeAccepted"
      class="glass-soft grid gap-3 p-4"
      role="note"
    >
      <p class="flex items-center gap-2 font-bold">
        <span aria-hidden="true">📷</span>{{ translate('auth.flow.photoNoticeTitle') }}
      </p>
      <p>{{ isTouchDevice ? translate('auth.flow.photoNoticePhone') : translate('auth.flow.photoNoticeComputer') }}</p>
      <button
        type="button"
        class="btn btn-primary w-full sm:w-fit"
        @click="isNoticeAccepted = true"
      >
        {{ translate('auth.flow.photoNoticeOk') }}
      </button>
    </div>
    <div v-else>
      <span class="label">{{ translate('auth.photo') }}<RequiredMark :is-required="false" /></span>
      <AvatarEditor
        :name="displayName"
        :current-url="previewUrl"
        :aria-describedby="errors.avatar ? errorId : undefined"
        @change="updateAvatar"
      />
      <FieldError
        :id="errorId"
        :message="errors.avatar"
      />
    </div>
    <p class="hint">
      {{ translate('auth.flow.photoSkippable') }}
    </p>
  </FlowStepFrame>
</template>
