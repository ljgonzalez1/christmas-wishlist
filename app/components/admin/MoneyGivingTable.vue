<script setup lang="ts">
import type { MoneyGivingRow } from '#shared/contracts/admin'
import { useI18n } from '~/composables/i18n'

/**
 * Who gives whose money or gift card and how much (largest first), with the total each person receives. A table
 * from the small breakpoint; stacked rows on phones (no sideways scrolling).
 */
const props = defineProps<{ rows: MoneyGivingRow[] }>()
const { translate, formatMoney, describeGiftName } = useI18n()
const byRecipient = computed(() => {
  const totals = new Map<string, { name: string, total: number, count: number }>()
  for (const row of props.rows) {
    const entry = totals.get(row.recipientPublicId) ?? { name: row.recipientName, total: 0, count: 0 }
    entry.total += row.amount
    entry.count++
    totals.set(row.recipientPublicId, entry)
  }
  return [...totals.values()].sort((left, right) => right.total - left.total || left.name.localeCompare(right.name))
})
const grandTotal = computed(() => props.rows.reduce((sum, row) => sum + row.amount, 0))
const describeRowGift = (row: MoneyGivingRow): string => describeGiftName({ name: row.giftName, kind: row.kind })
</script>

<template>
  <section class="card grid gap-3">
    <p class="text-sm text-muted">
      {{ translate('admin.activity.moneyLead') }}
    </p>
    <EmptyState
      v-if="!rows.length"
      :text="translate('admin.activity.moneyEmpty')"
    />
    <template v-else>
      <table class="hidden w-full text-left text-sm sm:table">
        <thead class="text-muted">
          <tr>
            <th class="py-1.5 pr-3 font-bold">
              {{ translate('admin.activity.moneyGiver') }}
            </th>
            <th class="py-1.5 pr-3 font-bold">
              {{ translate('admin.activity.moneyRecipient') }}
            </th>
            <th class="py-1.5 pr-3 font-bold">
              {{ translate('admin.activity.moneyGift') }}
            </th>
            <th class="py-1.5 text-right font-bold">
              {{ translate('admin.activity.moneyAmount') }}
            </th>
          </tr>
        </thead>
        <tbody class="divide-y divide-line/60">
          <tr
            v-for="row in rows"
            :key="`${row.giftId}-${row.giverPublicId}`"
          >
            <td class="break-words py-1.5 pr-3">
              {{ row.giverName }}
            </td>
            <td class="break-words py-1.5 pr-3">
              {{ row.recipientName }}
            </td>
            <td class="break-words py-1.5 pr-3">
              {{ row.kind === 'giftcard' ? '💳' : '💵' }} {{ describeRowGift(row) }}
            </td>
            <td class="whitespace-nowrap py-1.5 text-right font-bold">
              {{ formatMoney(row.amount) }}
            </td>
          </tr>
        </tbody>
        <tfoot>
          <tr class="border-t-2 border-line">
            <td
              colspan="3"
              class="py-1.5 font-bold"
            >
              {{ translate('admin.activity.moneyTotal') }}
            </td>
            <td class="whitespace-nowrap py-1.5 text-right font-extrabold">
              {{ formatMoney(grandTotal) }}
            </td>
          </tr>
        </tfoot>
      </table>
      <ul class="grid gap-1.5 sm:hidden">
        <li
          v-for="row in rows"
          :key="`${row.giftId}-${row.giverPublicId}`"
          class="glass-soft grid gap-0.5 px-3 py-2 text-sm"
        >
          <span class="flex items-baseline justify-between gap-2">
            <span class="min-w-0 break-words font-semibold">{{ row.giverName }} → {{ row.recipientName }}</span>
            <span class="shrink-0 font-bold">{{ formatMoney(row.amount) }}</span>
          </span>
          <span class="break-words text-muted">{{ row.kind === 'giftcard' ? '💳' : '💵' }} {{ describeRowGift(row) }}</span>
        </li>
        <li class="flex justify-between gap-2 px-3 font-bold">
          <span>{{ translate('admin.activity.moneyTotal') }}</span>
          <span>{{ formatMoney(grandTotal) }}</span>
        </li>
      </ul>
      <h3 class="label mt-2">
        {{ translate('admin.activity.moneyByRecipient') }}
      </h3>
      <ul class="grid gap-1 text-sm sm:grid-cols-2">
        <li
          v-for="entry in byRecipient"
          :key="entry.name"
          class="glass-soft flex justify-between gap-2 px-3 py-1.5"
        >
          <span class="min-w-0 break-words">{{ entry.name }} · {{ entry.count }}</span>
          <span class="shrink-0 font-bold">{{ formatMoney(entry.total) }}</span>
        </li>
      </ul>
    </template>
  </section>
</template>
