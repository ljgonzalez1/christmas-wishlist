<script setup lang="ts">
import type { PwaPlatform } from '~/utils/pwa/platform-detection'

/**
 * Generic device glyphs for the install instructions (phone, tablet, laptop, desktop, terminal…). They are drawn
 * here on purpose instead of copying vendor logos (trademarks); the platform name is always written next to them.
 */
defineProps<{ platform: PwaPlatform | 'safari' }>()
</script>

<template>
  <svg
    viewBox="0 0 24 24"
    width="24"
    height="24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <template v-if="platform === 'android'">
      <rect
        x="6"
        y="2.5"
        width="12"
        height="19"
        rx="2.5"
      />
      <path d="M10 18.5h4" />
      <circle
        cx="15"
        cy="6"
        r=".6"
        fill="currentColor"
      />
      <circle
        cx="15"
        cy="8.2"
        r=".6"
        fill="currentColor"
      />
      <circle
        cx="15"
        cy="10.4"
        r=".6"
        fill="currentColor"
      />
    </template>
    <template v-else-if="platform === 'ios'">
      <rect
        x="6"
        y="2.5"
        width="12"
        height="19"
        rx="3"
      />
      <path d="M12 14V8m0 0-2 2m2-2 2 2M9.5 12.5v3h5v-3" />
    </template>
    <template v-else-if="platform === 'ipados'">
      <rect
        x="3.5"
        y="3"
        width="17"
        height="18"
        rx="2.5"
      />
      <path d="M12 14V8m0 0-2 2m2-2 2 2M9.5 12.5v3h5v-3" />
    </template>
    <template v-else-if="platform === 'macos' || platform === 'chromeos'">
      <rect
        x="4"
        y="4.5"
        width="16"
        height="11"
        rx="1.5"
      />
      <path d="M2 19h20l-1.5-3.5h-17z" />
    </template>
    <template v-else-if="platform === 'windows'">
      <rect
        x="2.5"
        y="3.5"
        width="19"
        height="13"
        rx="1.5"
      />
      <path d="M2.5 7h19M9 20.5h6M12 16.5v4" />
      <circle
        cx="5"
        cy="5.3"
        r=".5"
        fill="currentColor"
      />
    </template>
    <template v-else-if="platform === 'linux'">
      <rect
        x="2.5"
        y="4"
        width="19"
        height="16"
        rx="2"
      />
      <path d="m6.5 10 3 2.5-3 2.5M12 15.5h5" />
    </template>
    <template v-else-if="platform === 'safari'">
      <rect
        x="3"
        y="4"
        width="18"
        height="16"
        rx="2"
      />
      <path d="M3 8h18M12 17v-6m0 0-2 2m2-2 2 2" />
    </template>
    <template v-else>
      <circle
        cx="12"
        cy="12"
        r="9"
      />
      <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
    </template>
  </svg>
</template>
