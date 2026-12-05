<script setup lang="ts">
import { PAGE_PATHS } from '#shared/constants/routes'
import { useOwnPaths } from '~/composables/own-paths'

/** /me → the member's own list at their own address (redirected while rendering on the server). */
const { owner, buildOwnPagePath } = useOwnPaths()
await navigateTo(owner.value ? buildOwnPagePath('list') : PAGE_PATHS.signIn, { replace: true })
</script>

<template>
  <div />
</template>
