<script setup lang="ts">
import type { Gift } from '#shared/contracts/gift'
import { buildMemberPath } from '#shared/constants/routes'
import { useCategories } from '~/composables/categories'
import { useI18n } from '~/composables/i18n'

/** What the gift is: for whom, how much it is wanted, category, variant, where to buy it (and where else) and the notes. */
defineProps<{ gift: Gift, isOwner: boolean }>()
const emit = defineEmits<{ leave: [] }>()
const { translate } = useI18n()
const { describeCategory } = useCategories()
</script>

<template>
  <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
    <template v-if="!isOwner">
      <dt class="font-bold text-muted">
        {{ translate('giftDetail.for') }}
      </dt>
      <dd>
        <NuxtLink
          :to="buildMemberPath(gift.ownerPublicId)"
          class="link"
          @click="emit('leave')"
        >
          {{ gift.ownerName }}
        </NuxtLink>
      </dd>
    </template>
    <dt class="font-bold text-muted">
      {{ translate('giftDetail.priority') }}
    </dt>
    <dd>{{ translate(`priority.p${gift.priority as 1 | 2 | 3}`) }}</dd>
    <template v-if="gift.units.quantity > 1">
      <dt class="font-bold text-muted">
        {{ translate('giftDetail.quantity') }}
      </dt>
      <dd>
        {{ translate('gift.units', { count: gift.units.quantity }) }}
        <span v-if="gift.units.free !== null">· {{ translate('gift.unitsFree', { free: gift.units.free, count: gift.units.quantity }) }}</span>
        <span class="block text-muted">{{ gift.units.partialOk ? translate('giftForm.partialSomeHint') : translate('giftForm.partialAllHint') }}</span>
      </dd>
    </template>
    <template v-if="describeCategory(gift.categoryId)">
      <dt class="font-bold text-muted">
        {{ translate('giftDetail.category') }}
      </dt>
      <dd>{{ describeCategory(gift.categoryId) }}</dd>
    </template>
    <template v-if="gift.variant">
      <dt class="font-bold text-muted">
        {{ translate('giftDetail.variant') }}
      </dt>
      <dd>{{ gift.variant }}</dd>
    </template>
    <template v-if="gift.store || gift.url">
      <dt class="font-bold text-muted">
        {{ gift.kind === 'giftcard' ? translate('giftForm.giftcardStore') : translate('giftDetail.where') }}
      </dt>
      <dd class="grid gap-1">
        <span v-if="gift.store">{{ gift.store }}</span>
        <a
          v-if="gift.url"
          :href="gift.url"
          target="_blank"
          rel="noopener noreferrer nofollow"
          class="link"
        >{{ translate('giftDetail.openStore') }}</a>
      </dd>
    </template>
    <template v-if="gift.altStore || gift.altUrl">
      <dt class="font-bold text-muted">
        {{ translate('giftDetail.alsoWhere') }}
      </dt>
      <dd class="grid gap-1">
        <span v-if="gift.altStore">{{ gift.altStore }}</span>
        <a
          v-if="gift.altUrl"
          :href="gift.altUrl"
          target="_blank"
          rel="noopener noreferrer nofollow"
          class="link"
        >{{ translate('giftDetail.openAltStore') }}</a>
      </dd>
    </template>
  </dl>
  <p
    v-if="gift.secondhandOk"
    class="chip w-fit"
  >
    {{ translate('gift.secondhand') }}
  </p>
  <div v-if="gift.notes">
    <h3 class="label">
      {{ translate('giftDetail.notes') }}
    </h3>
    <SafeMarkdown :text="gift.notes" />
  </div>
</template>
