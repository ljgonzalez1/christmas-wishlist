<script setup lang="ts">
import type { FamilyMember } from '#shared/contracts/account'
import type { Category } from '#shared/contracts/gift'
import type { GiftFilters } from '~/composables/gift-explorer'
import { useI18n } from '~/composables/i18n'

/**
 * Search, person, category and maximum price (edited in place; results update as they change). The order is always
 * the same (16.4): most wanted first and, among equally wanted gifts, the ones that may be second-hand first.
 */
const props = defineProps<{ filters: GiftFilters, members: FamilyMember[], categories: Category[] }>()
const { translate, getCategoryName } = useI18n()
const form = toRef(props, 'filters')
const fieldIds = { search: useId(), owner: useId(), category: useId(), maxPrice: useId() }
</script>

<template>
  <form
    method="post"
    class="glass grid grid-cols-1 gap-2 p-2.5 min-[360px]:grid-cols-2 sm:gap-3 sm:p-4 lg:grid-cols-4"
    role="search"
    @submit.prevent
  >
    <div class="col-span-full">
      <label
        :for="fieldIds.search"
        class="label"

        data-no-mark
      >{{ translate('common.search') }}</label>
      <input
        :id="fieldIds.search"
        v-model="form.search"
        type="search"
        class="input"
        maxlength="80"
        :placeholder="translate('explore.searchPh')"
      >
    </div>
    <div class="min-w-0">
      <label
        :for="fieldIds.owner"
        class="label"

        data-no-mark
      >{{ translate('explore.person') }}</label>
      <select
        :id="fieldIds.owner"
        v-model="form.owner"
        class="input"
      >
        <option value="">
          {{ translate('explore.allPeople') }}
        </option>
        <option
          v-for="member in members"
          :key="member.id"
          :value="member.publicId"
        >
          {{ member.nickname || member.name }}
        </option>
      </select>
    </div>
    <div class="min-w-0">
      <label
        :for="fieldIds.category"
        class="label"

        data-no-mark
      >{{ translate('giftForm.category') }}</label>
      <select
        :id="fieldIds.category"
        v-model="form.categoryId"
        class="input"
      >
        <option :value="null">
          {{ translate('explore.allCategories') }}
        </option>
        <option
          v-for="category in categories"
          :key="category.id"
          :value="category.id"
        >
          {{ category.emoji }} {{ getCategoryName(category) }}
        </option>
      </select>
    </div>
    <div class="min-w-0 lg:col-span-2">
      <label
        :for="fieldIds.maxPrice"
        class="label"

        data-no-mark
      >{{ translate('explore.maxPrice') }}</label>
      <MoneyInput
        :id="fieldIds.maxPrice"
        v-model="form.maxPrice"
      />
    </div>
    <p class="col-span-full flex items-center gap-1.5 text-sm text-muted">
      <StarsBadge
        :priority="3"
        size="sm"
        aria-hidden="true"
      />
      <span>{{ translate('explore.sortedByWish') }}</span>
    </p>
  </form>
</template>
