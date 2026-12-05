<script setup lang="ts">
/**
 * The frame every layout shares: a full-height column with the layout's header, the main landmark (target of the
 * skip link, focusable) and a footer. An optional aside sits next to the main content inside `bodyClass`.
 */
withDefaults(defineProps<{ rootClass?: string, bodyClass?: string, mainClass?: string }>(), {
  rootClass: '',
  bodyClass: 'contents',
  mainClass: 'container-app flex-1 py-3 sm:py-6',
})
</script>

<template>
  <div
    class="flex min-h-dvh flex-col"
    :class="rootClass"
  >
    <slot name="header" />
    <slot name="before-main" />
    <div :class="bodyClass">
      <slot name="aside" />
      <main
        id="main"
        tabindex="-1"
        class="outline-none"
        :class="mainClass"
      >
        <slot />
      </main>
    </div>
    <slot name="footer">
      <AppFooter />
    </slot>
    <slot name="after" />
  </div>
</template>
