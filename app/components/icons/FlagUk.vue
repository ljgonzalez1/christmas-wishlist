<script setup lang="ts">
/** Union Jack: saltires of St Andrew and St Patrick overlaid + cross of St George. */
const idPrefix = useId()
</script>

<template>
  <svg
    viewBox="0 0 60 30"
    aria-hidden="true"
    focusable="false"
    class="rounded-[3px] shadow-sm ring-1 ring-black/10"
  >
    <defs>
      <clipPath :id="`${idPrefix}-s`">
        <path d="M0,0 v30 h60 v-30 z" />
      </clipPath>
      <clipPath :id="`${idPrefix}-t`">
        <path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z" />
      </clipPath>
    </defs>
    <g :clip-path="`url(#${idPrefix}-s)`">
      <path
        d="M0,0 v30 h60 v-30 z"
        fill="#012169"
      />
      <path
        d="M0,0 L60,30 M60,0 L0,30"
        stroke="#fff"
        stroke-width="6"
      />
      <path
        d="M0,0 L60,30 M60,0 L0,30"
        :clip-path="`url(#${idPrefix}-t)`"
        stroke="#C8102E"
        stroke-width="4"
      />
      <path
        d="M30,0 v30 M0,15 h60"
        stroke="#fff"
        stroke-width="10"
      />
      <path
        d="M30,0 v30 M0,15 h60"
        stroke="#C8102E"
        stroke-width="6"
      />
    </g>
  </svg>
</template>
