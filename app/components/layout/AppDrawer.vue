<script setup lang="ts">
/**
 * Side drawer (dialog) sliding in from the left or right. Teleported to #teleports (where Nuxt renders teleports on
 * the server, so hydration matches); closes with Esc, the backdrop or
 * any navigation; locks the page scroll while open and keeps the keyboard focus inside. Slides with transform
 * and opacity only (no layout jumps).
 */
const isOpen = defineModel<boolean>({ default: false })
const props = withDefaults(defineProps<{ label: string, side?: 'left' | 'right' }>(), { side: 'left' })
const panel = ref<HTMLElement | null>(null)
const route = useRoute()
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, [tabindex]:not([tabindex="-1"])'
let previouslyFocused: HTMLElement | null = null

function closeDrawer(): void {
  isOpen.value = false
}

watch(() => route.fullPath, closeDrawer)
watch(isOpen, async (isNowOpen) => {
  if (import.meta.server) return
  document.documentElement.classList.toggle('ln-scroll-lock', isNowOpen)
  if (!isNowOpen) return previouslyFocused?.focus?.()
  previouslyFocused = document.activeElement as HTMLElement | null
  await nextTick()
  panel.value?.focus()
})
onBeforeUnmount(() => {
  if (import.meta.client) document.documentElement.classList.remove('ln-scroll-lock')
})

/** Tab and Shift+Tab wrap around inside the panel. */
function trapFocus(event: KeyboardEvent, container: HTMLElement): void {
  const focusable = [...container.querySelectorAll<HTMLElement>(FOCUSABLE)]
  const firstElement = focusable[0]
  const lastElement = focusable[focusable.length - 1]
  if (!firstElement || !lastElement) return
  const active = document.activeElement
  if (event.shiftKey && (active === firstElement || active === container)) {
    event.preventDefault()
    lastElement.focus()
  }
  else if (!event.shiftKey && active === lastElement) {
    event.preventDefault()
    firstElement.focus()
  }
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') closeDrawer()
  else if (event.key === 'Tab' && panel.value) trapFocus(event, panel.value)
}
</script>

<template>
  <Teleport to="#teleports">
    <Transition name="drawer">
      <div
        v-if="isOpen"
        class="ln-veil fixed inset-0 z-[70]"
        @click.self="closeDrawer"
        @keydown="handleKeydown"
      >
        <aside
          ref="panel"
          role="dialog"
          aria-modal="true"
          :aria-label="props.label"
          tabindex="-1"
          :data-side="props.side"
          class="drawer-panel glass-strong absolute inset-y-0 flex w-[min(19rem,86vw)] flex-col overflow-y-auto overscroll-contain rounded-none outline-none"
          :class="props.side === 'left'
            ? 'left-0 rounded-r-[var(--radius-glass)] border-l-0 pl-[max(0.75rem,env(safe-area-inset-left))] pr-3'
            : 'right-0 rounded-l-[var(--radius-glass)] border-r-0 pr-[max(0.75rem,env(safe-area-inset-right))] pl-3'"
          style="padding-top: max(0.75rem, env(safe-area-inset-top)); padding-bottom: max(0.75rem, env(safe-area-inset-bottom))"
        >
          <slot :close="closeDrawer" />
        </aside>
      </div>
    </Transition>
  </Teleport>
</template>
