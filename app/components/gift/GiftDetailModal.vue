<script setup lang="ts">
import { isReadOnlyConnection, useConnectionState } from '~/composables/connectivity'
import { useGiftDetail } from '~/composables/gift-detail'
import { useGiftGroupDialog } from '~/composables/gift-dialogs'
import { useI18n } from '~/composables/i18n'
import { useSessionState } from '~/composables/session-state'

/** Gift details: what it is, the owner's actions, or reserving, tracking and sharing it. */
const { translate, formatMoney, describeGiftName, describeGiftPrice } = useI18n()
const session = useSessionState()
const { dialog, gift, isLoading, loadError, closeGiftDetail, showUpdatedGift, saveTracking } = useGiftDetail()
const connection = useConnectionState()
const isOwner = computed(() => !!gift.value && gift.value.ownerId === session.value.user?.id)
/** Offline or in maintenance nothing can be changed: the actions give way to a short note */
const isReadOnly = computed(() => isReadOnlyConnection(connection.value))
const { openGiftGroup } = useGiftGroupDialog()

/** An option leads back to its whole group: that is where it is chosen. */
function showGroup(): void {
  const current = gift.value
  if (!current?.group) return
  closeGiftDetail()
  openGiftGroup(current.group, [current])
}
</script>

<template>
  <BaseModal
    :open="dialog.isOpen"
    :title="gift ? describeGiftName(gift) : translate('giftDetail.title')"
    size="lg"
    @close="closeGiftDetail"
  >
    <div
      v-if="isLoading"
      class="grid place-items-center py-16"
    >
      <AppLoader />
    </div>
    <p
      v-else-if="loadError"
      class="field-error"
    >
      {{ loadError }}
    </p>
    <div
      v-else-if="gift"
      class="grid gap-4 sm:gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]"
    >
      <div class="grid content-start gap-3">
        <GiftPhotoGallery :gift="gift" />
        <p class="text-2xl font-extrabold">
          {{ describeGiftPrice(gift) }} <span
            v-if="gift.kind === 'item'"
            class="text-sm font-semibold text-muted"
          >· {{ translate('giftDetail.estimated') }}</span>
        </p>
        <p
          v-if="gift.salePrice"
          class="-mt-2 text-sm font-bold text-ok"
        >
          🏷 {{ translate('giftDetail.salePrice') }}: {{ translate('giftDetail.salePriceNote', { price: formatMoney(gift.salePrice) }) }}
        </p>
      </div>
      <div class="grid min-w-0 content-start gap-4">
        <div
          v-if="gift.group"
          class="glass-soft flex flex-wrap items-center justify-between gap-2 p-3"
        >
          <CombinedBadge
            v-if="gift.group.kind === 'set'"
            class="min-w-0 break-words"
            :text="translate('sets.elementOf', { name: gift.group.name })"
          />
          <span
            v-else
            class="chip min-w-0 break-words"
          >{{ translate('groups.optionOf', { name: gift.group.name }) }}</span>
          <span
            v-if="gift.group.kind === 'set' && gift.alternative && gift.alternative.units > 1"
            class="chip"
          >{{ translate('sets.unitsPerSet', { count: gift.alternative.units }) }}</span>
          <button
            type="button"
            class="btn btn-ghost btn-sm"
            @click="showGroup"
          >
            {{ gift.group.kind === 'set' ? translate('sets.seeSet') : translate('groups.seeAll') }}
          </button>
        </div>
        <GiftFacts
          :gift="gift"
          :is-owner="isOwner"
          @leave="closeGiftDetail"
        />
        <p
          v-if="isReadOnly"
          class="glass-soft p-3 text-sm font-semibold"
        >
          {{ connection === 'maintenance' ? translate('errors.maintenance') : translate('errors.offline') }}
        </p>
        <GiftOwnerPanel
          v-else-if="isOwner"
          :gift="gift"
        />
        <MoneyPledgePanel
          v-else-if="gift.money && gift.group?.kind !== 'set'"
          :key="`${gift.id}-${gift.money.myPledge?.updatedAt ?? 'new'}`"
          :gift="gift"
          :money="gift.money"
        />
        <GiftGiverPanel
          v-else
          :gift="gift"
          @updated="showUpdatedGift"
          @save-tracking="saveTracking"
          @leave="closeGiftDetail"
        />
      </div>
    </div>
  </BaseModal>
</template>
