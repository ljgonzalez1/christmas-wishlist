<script setup lang="ts">
/** An option's stars and, when second hand is fine, the green badge (in a group's list of options). */
defineProps<{ priority: number, secondhandOk: boolean }>()
</script>

<template>
  <span class="flex shrink-0 items-center gap-1.5 self-start pt-0.5">
    <StarsBadge
      :priority="priority"
      size="sm"
    />
    <SecondhandBadge
      v-if="secondhandOk"
      size="sm"
    />
  </span>
</template>
