<script setup lang="ts">
import type { AdminGiftPerspective, AdminGiftView } from '#shared/contracts/admin-gifts'
import { useGiftEditorDialog, useGiftListVersion } from '~/composables/gift-dialogs'
import { useI18n } from '~/composables/i18n'
import { useAdminGiftService } from '~/composables/services'
import { readFailureMessage } from '~/utils/failure-message'

/**
 * A member's gift for the admin (16.6): as anybody who could give it sees it, or as the person who asked for it —
 * from there the admin edits any field for them (the gift form in admin mode). Nothing here acts as a member.
 */
const props = defineProps<{ giftId: string | null }>()
const emit = defineEmits<{ close: [] }>()
const { translate, formatMoney, describeGiftName, describeGiftPrice } = useI18n()
const adminGiftService = useAdminGiftService()
const { openGiftEditing } = useGiftEditorDialog()
const { version } = useGiftListVersion()
const perspective = ref<AdminGiftPerspective>('giver')
const view = ref<AdminGiftView | null>(null)
const loadError = ref<string | null>(null)
const isLoading = ref(false)
const gift = computed(() => (view.value?.perspective === perspective.value ? view.value.gift : null))
const tabOptions = computed(() => [
  { value: 'giver' as const, label: translate('admin.gifts.asGiver') },
  { value: 'owner' as const, label: translate('admin.gifts.asOwner') },
])

async function loadView(): Promise<void> {
  const giftId = props.giftId
  if (!giftId) return
  isLoading.value = true
  loadError.value = null
  try {
    view.value = await adminGiftService.fetchGiftView(giftId, perspective.value)
  }
  catch (error) {
    loadError.value = readFailureMessage(error, translate('common.unknownError'))
  }
  finally {
    isLoading.value = false
  }
}

watch(() => props.giftId, (giftId) => {
  view.value = null
  perspective.value = 'giver'
  if (giftId) void loadView()
}, { immediate: true })
watch([perspective, version], () => void loadView())

function editForOwner(): void {
  if (gift.value && perspective.value === 'owner') openGiftEditing(gift.value, true)
}
</script>

<template>
  <BaseModal
    :open="giftId !== null"
    :title="gift ? describeGiftName(gift) : translate('admin.gifts.previewTitle')"
    size="lg"
    @close="emit('close')"
  >
    <div class="grid gap-4">
      <SegmentedTabs
        v-model="perspective"
        :options="tabOptions"
      />
      <p class="glass-soft p-3 text-sm font-semibold">
        {{ perspective === 'giver' ? translate('admin.gifts.asGiverNote') : translate('admin.gifts.asOwnerNote') }}
      </p>
      <div
        v-if="isLoading && !gift"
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
          <span
            v-if="gift.group"
            class="chip min-w-0 break-words"
          >{{ translate(gift.group.kind === 'set' ? 'sets.elementOf' : 'groups.optionOf', { name: gift.group.name }) }}</span>
          <GiftFacts
            :gift="gift"
            :is-owner="perspective === 'owner'"
          />
          <button
            v-if="perspective === 'owner'"
            type="button"
            class="btn btn-primary w-fit"
            @click="editForOwner"
          >
            <LottieIcon name="pencil" />{{ translate('admin.gifts.edit') }}
          </button>
        </div>
      </div>
    </div>
  </BaseModal>
</template>
