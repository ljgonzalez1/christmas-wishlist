<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import { type ToastKind, useToast, useToastList } from '~/composables/toast'

const toasts = useToastList()
const { dismissToast } = useToast()
const { translate } = useI18n()
const ICONS: Record<ToastKind, string> = { success: '✅', error: '⚠️', info: 'ℹ️' }
</script>

<template>
  <div
    :aria-label="translate('toast.region')"
    aria-live="polite"
    class="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex flex-col items-center gap-2 px-3 pb-safe portrait-phone:bottom-24 landscape-phone:pl-24"
  >
    <TransitionGroup
      enter-from-class="translate-y-4 opacity-0"
      leave-to-class="translate-y-4 opacity-0"
      enter-active-class="transition duration-300"
      leave-active-class="transition duration-200"
    >
      <div
        v-for="toast in toasts"
        :key="toast.id"
        :role="toast.kind === 'error' ? 'alert' : 'status'"
        class="glass-strong pointer-events-auto flex w-full max-w-md items-start gap-3 px-4 py-3"
      >
        <span aria-hidden="true">{{ ICONS[toast.kind] }}</span>
        <p class="min-w-0 flex-1 font-semibold">
          {{ toast.message }}
        </p>
        <button
          type="button"
          class="-m-1 grid size-8 shrink-0 place-items-center rounded-full hover:bg-surface"
          :aria-label="translate('toast.close')"
          @click="dismissToast(toast.id)"
        >
          <LottieIcon name="close" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>
