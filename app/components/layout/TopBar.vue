<script setup lang="ts">
/** The glass bar at the top of a layout (logo on the left, actions on the right); a <nav> when it has a label. */
withDefaults(defineProps<{ label?: string, isSticky?: boolean }>(), { label: '', isSticky: true })
</script>

<template>
  <header
    class="pt-[max(0.25rem,env(safe-area-inset-top))] sm:pt-safe"
    :class="isSticky ? 'sticky top-0 z-40 landscape-phone:pt-1' : ''"
  >
    <div class="container-app">
      <component
        :is="label ? 'nav' : 'div'"
        class="glass flex h-12 items-center gap-1 px-1 sm:h-15 sm:gap-1.5 sm:px-2.5 landscape-phone:h-11"
        :aria-label="label || undefined"
      >
        <slot />
      </component>
    </div>
  </header>
</template>
