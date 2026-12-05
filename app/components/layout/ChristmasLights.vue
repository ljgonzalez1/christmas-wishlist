<script setup lang="ts">
/**
 * A string of Christmas lights under the header. The string is a small tile (lights.svg, bundled by the build; six bulbs on a
 * wire) repeated sideways: bulbs keep the same size, spacing and twinkling speed on a phone and on a 4K screen
 * (the old drawing was stretched to the width, so on wide screens the wave crossed far more pixels per second).
 * Pure CSS: the server and the browser render the same; still tile with animations off or reduced.
 */
</script>

<template>
  <div
    class="ln-lights pointer-events-none"
    aria-hidden="true"
  />
</template>
