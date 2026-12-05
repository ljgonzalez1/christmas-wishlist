<script setup lang="ts">
import type { SignUpDraft } from '~/composables/sign-up-draft'
import { useConfirmDialog } from '~/composables/confirm-dialog'
import { useI18n } from '~/composables/i18n'
import { useSiteSettings } from '~/composables/site-settings'

/**
 * Likes, dislikes and sizes: highly recommended. Leaving likes and dislikes blank asks first, because that is what
 * helps the people giving gifts the most.
 */
const props = defineProps<{ draft: SignUpDraft, focusOnMount: boolean }>()
const emit = defineEmits<{ continue: [], back: [] }>()
const { translate } = useI18n()
const settings = useSiteSettings()
const { requestConfirmation } = useConfirmDialog()
const details = props.draft.details
const errors = computed(() => props.draft.listVisibleErrors('likes'))
const isBlank = computed(() => !details.likes.trim() && !details.dislikes.trim())

async function askBeforeContinuing(): Promise<void> {
  const isConfirmed = !isBlank.value || await requestConfirmation({
    title: translate('auth.flow.likesBlankTitle'),
    message: translate('auth.flow.likesBlankMessage'),
    confirmLabel: translate('auth.flow.likesBlankConfirm'),
  })
  if (isConfirmed) emit('continue')
}
</script>

<template>
  <FlowStepFrame
    :title="translate('auth.flow.likes.title')"
    :lead="translate('auth.flow.likes.lead')"
    :can-continue="draft.isStepValid('likes')"
    :focus-on-mount="focusOnMount"
    @continue="askBeforeContinuing"
    @back="emit('back')"
    @blocked="draft.revealStepErrors('likes')"
  >
    <LikesFields
      v-model:likes="details.likes"
      v-model:dislikes="details.dislikes"
      :is-required="settings.accountRequiredFields.likes"
    />
    <FieldError :message="errors.likes" />
    <fieldset>
      <legend class="label">
        {{ translate('auth.flow.sizesTitle') }}<RequiredMark :is-required="settings.accountRequiredFields.sizes" />
      </legend>
      <div class="grid gap-2">
        <SizeFields :values="details" />
        <FieldError :message="errors.shirtSize" />
      </div>
    </fieldset>
  </FlowStepFrame>
</template>
