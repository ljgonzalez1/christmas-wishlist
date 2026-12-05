<script setup lang="ts">
import type { Gift } from '#shared/contracts/gift'
import { useGiftActions } from '~/composables/gift-actions'
import { useGiftDetailDialog, useGiftEditorDialog } from '~/composables/gift-dialogs'
import { useI18n } from '~/composables/i18n'
import { useSiteSettings } from '~/composables/site-settings'
import { buildGiftEditLocks } from '~/utils/gift-edit-locks'

/**
 * The owner's view of their own gift: givers named to them and, only when the admin lets owners see claims, whether
 * it is covered (then only what the admin's rules leave open can be edited). Removing is always possible: a claimed
 * gift is only withdrawn.
 */
const props = defineProps<{ gift: Gift }>()
const { translate } = useI18n()
const { deleteGift, markGiftReceived } = useGiftActions()
const { closeGiftDetail } = useGiftDetailDialog()
const { openGiftEditing } = useGiftEditorDialog()
const settings = useSiteSettings()
/** Covered, something may still change (the admin decides what: shared/domain/gift-edit-rules) */
const canEdit = computed(() => props.gift.isClaimed !== true || Object.values(buildGiftEditLocks(settings.value, props.gift)).some(isLocked => !isLocked))

function editGift(): void {
  closeGiftDetail()
  openGiftEditing(props.gift)
}
</script>

<template>
  <div class="grid gap-3">
    <p
      v-if="gift.revealedGivers.length"
      class="glass-soft ln-pop-in flex items-center gap-3 border-berry-400/40 bg-berry-500/10 p-3 font-semibold"
    >
      <LottiePlayer
        name="heart"
        :loop="false"
        class="size-10 shrink-0"
      />
      <span>{{ translate('reveal.ownerSees', { names: gift.revealedGivers.join(', ') }) }}<template v-if="gift.hiddenGivers"> {{ translate('reveal.andOthers', { count: gift.hiddenGivers }) }}</template></span>
    </p>
    <p
      v-if="gift.isClaimed === true"
      class="glass-soft border-gold-400 bg-gold-400/10 p-3 text-sm font-semibold"
    >
      {{ canEdit ? translate('giftDetail.ownerPartlyLocked') : translate('giftDetail.ownerLocked') }}
    </p>
    <div class="flex flex-wrap gap-2">
      <button
        v-if="canEdit"
        type="button"
        class="btn btn-ghost"
        @click="editGift"
      >
        <LottieIcon name="pencil" />{{ translate('common.edit') }}
      </button>
      <button
        type="button"
        class="btn btn-ghost"
        @click="markGiftReceived(gift, !gift.received)"
      >
        <LottieIcon :name="gift.received ? 'gift' : 'check'" />{{ gift.received ? translate('giftDetail.toggleWanted') : translate('giftDetail.toggleReceived') }}
      </button>
      <button
        type="button"
        class="btn btn-danger"
        @click="deleteGift(gift)"
      >
        <LottieIcon name="trash" />{{ translate('common.delete') }}
      </button>
    </div>
  </div>
</template>
