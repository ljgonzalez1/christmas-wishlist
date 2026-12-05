<script setup lang="ts">
import { useI18n } from '~/composables/i18n'

/** What the person likes and what to avoid; simple Markdown (lists, italics, bold) is shown formatted. */
const likes = defineModel<string>('likes', { required: true })
const dislikes = defineModel<string>('dislikes', { required: true })
withDefaults(defineProps<{ isRequired?: boolean }>(), { isRequired: false })
const { translate } = useI18n()
const fieldIds = { likes: useId(), dislikes: useId(), hint: useId() }
const TEXT_MAX_LENGTH = 500
</script>

<template>
  <div class="grid gap-3 sm:gap-4">
    <div>
      <label
        :for="fieldIds.likes"
        class="label"
      >{{ translate('settings.likes') }}<RequiredMark :is-required="isRequired" /></label>
      <textarea
        :id="fieldIds.likes"
        v-model="likes"
        class="input min-h-28"
        :maxlength="TEXT_MAX_LENGTH"
        :aria-required="isRequired"
        :aria-describedby="fieldIds.hint"
        :placeholder="translate('settings.likesPh')"
      />
    </div>
    <div>
      <label
        :for="fieldIds.dislikes"
        class="label"
      >{{ translate('settings.dislikes') }}<RequiredMark :is-required="false" /></label>
      <textarea
        :id="fieldIds.dislikes"
        v-model="dislikes"
        class="input min-h-24"
        :maxlength="TEXT_MAX_LENGTH"
        :aria-describedby="fieldIds.hint"
      />
    </div>
    <p
      :id="fieldIds.hint"
      class="hint"
    >
      {{ translate('settings.markdownHint') }}
    </p>
  </div>
</template>
