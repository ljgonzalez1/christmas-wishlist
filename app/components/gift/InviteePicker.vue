<script setup lang="ts">
import type { FamilyMember } from '#shared/contracts/account'
import { MAX_SPLIT_PARTICIPANTS } from '#shared/constants/limits'
import { useI18n } from '~/composables/i18n'

/** Registered people to invite, picked by photo and name (tap to select or unselect). E-mails never show here. */
const props = defineProps<{ members: FamilyMember[], selected: string[], isFull: boolean, error?: string | null }>()
const emit = defineEmits<{ toggle: [publicId: string] }>()
const { translate } = useI18n()
const selectedSet = computed(() => new Set(props.selected))
</script>

<template>
  <fieldset>
    <legend class="label">
      {{ translate('split.whoTitle') }}
    </legend>
    <div class="grid gap-2">
      <p class="hint mt-0">
        {{ translate('split.whoHint', { max: MAX_SPLIT_PARTICIPANTS }) }}
      </p>
      <ul
        v-if="members.length"
        class="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-1.5"
      >
        <li
          v-for="member in members"
          :key="member.publicId"
        >
          <button
            type="button"
            class="flex w-full flex-col items-center gap-1 rounded-2xl border p-2 text-center text-sm transition"
            :class="selectedSet.has(member.publicId) ? 'border-pine-500 bg-pine-500/15 font-bold' : 'border-line-soft bg-surface-soft'"
            :aria-pressed="selectedSet.has(member.publicId)"
            :disabled="isFull && !selectedSet.has(member.publicId)"
            @click="emit('toggle', member.publicId)"
          >
            <UserAvatar
              :name="member.name"
              :url="member.avatarUrl"
            />
            <span class="line-clamp-2 min-w-0">{{ member.nickname || member.name }}</span>
          </button>
        </li>
      </ul>
      <p
        v-else
        class="text-sm text-muted"
      >
        {{ translate('split.nobodyToInvite') }}
      </p>
      <FieldError :message="error" />
    </div>
  </fieldset>
</template>
