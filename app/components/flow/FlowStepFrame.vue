<script setup lang="ts">
import { useI18n } from '~/composables/i18n'

/**
 * One sign-up screen: its heading (focused when the screen slides in, so it is announced), the fields, and
 * back/next. "Next" stays visibly locked until the step is valid; trying it anyway reveals what is missing and
 * moves the focus to the first field to fix.
 */
const props = withDefaults(defineProps<{
  title: string
  lead?: string
  canContinue?: boolean
  canGoBack?: boolean
  isBusy?: boolean
  continueLabel?: string
  focusOnMount?: boolean
}>(), { lead: '', canContinue: true, canGoBack: true, isBusy: false, continueLabel: '', focusOnMount: true })
const emit = defineEmits<{ continue: [], back: [], blocked: [] }>()
const { translate } = useI18n()
const heading = ref<HTMLElement | null>(null)
const form = ref<HTMLFormElement | null>(null)
const ids = { title: useId(), lead: useId(), blocked: useId() }

onMounted(() => {
  if (props.focusOnMount) heading.value?.focus()
})

async function tryContinue(): Promise<void> {
  if (props.isBusy) return
  if (props.canContinue) return emit('continue')
  emit('blocked')
  await nextTick()
  const firstInvalidField = form.value?.querySelector<HTMLElement>('[aria-invalid="true"]')
  firstInvalidField?.focus()
}
</script>

<template>
  <form
    ref="form"
    method="post"
    class="grid gap-4 sm:gap-5"
    novalidate
    :aria-labelledby="ids.title"
    :aria-describedby="lead ? ids.lead : undefined"
    @submit.prevent="tryContinue"
  >
    <div>
      <h2
        :id="ids.title"
        ref="heading"
        class="text-xl font-extrabold outline-none sm:text-2xl"
        tabindex="-1"
      >
        {{ title }}
      </h2>
      <p
        v-if="lead"
        :id="ids.lead"
        class="mt-1 text-sm text-muted sm:text-base"
      >
        {{ lead }}
      </p>
    </div>
    <slot />
    <RequiredLegend />
    <div class="actions">
      <button
        v-if="canGoBack"
        type="button"
        class="btn btn-ghost"
        :disabled="isBusy"
        @click="emit('back')"
      >
        <span aria-hidden="true">←</span> {{ translate('common.back') }}
      </button>
      <slot name="actions">
        <button
          type="submit"
          class="btn btn-primary grow"
          :class="{ 'cursor-not-allowed opacity-55': !canContinue }"
          :aria-disabled="!canContinue || isBusy"
          :aria-describedby="canContinue ? undefined : ids.blocked"
        >
          <span
            v-if="isBusy"
            class="spinner"
            aria-hidden="true"
          />{{ continueLabel || translate('auth.continue') }} <span aria-hidden="true">→</span>
        </button>
      </slot>
    </div>
    <p
      v-if="!canContinue"
      :id="ids.blocked"
      class="hint -mt-2"
    >
      {{ translate('auth.continueBlocked') }}
    </p>
  </form>
</template>
