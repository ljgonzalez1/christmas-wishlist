<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import { useMemberPage } from '~/composables/member-page'
import { useSession } from '~/composables/session'

/** Someone's list (or one's own), rendered on the server. */
const { translate } = useI18n()
// At the member's own address (user path template) the list is their own: no id in the path
const { account } = useSession()
const publicId = String(useRoute().params.publicId ?? account.value?.publicId ?? '').toLowerCase()
const { page, receivedGifts, availableGifts, claimedGifts, wishedTotal, describeAddress } = await useMemberPage(publicId)
useHead(() => ({ title: page.value ? (page.value.isMe ? translate('profile.myList') : translate('profile.listOf', { name: page.value.user.name })) : undefined }))
</script>

<template>
  <div
    v-if="page"
    class="grid gap-3 sm:gap-6"
  >
    <MemberProfileCard
      :member="page.user"
      :is-own-list="page.isMe"
      :address-text="describeAddress(page.user.address)"
    />
    <OwnGiftTabs
      v-if="page.isMe"
      :open-gifts="availableGifts"
      :claimed-gifts="claimedGifts"
      :received-gifts="receivedGifts"
      :wished-total="wishedTotal"
    />
    <OtherMemberGifts
      v-else
      :owner-name="page.user.name"
      :available-gifts="availableGifts"
      :claimed-gifts="claimedGifts"
    />
  </div>
</template>
