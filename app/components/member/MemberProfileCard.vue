<script setup lang="ts">
import type { FamilyMember, OwnAccount } from '#shared/contracts/account'
import { useGiftEditorDialog } from '~/composables/gift-dialogs'
import { useI18n } from '~/composables/i18n'
import { useOwnPaths } from '~/composables/own-paths'

/**
 * Header of a list: who it belongs to and what helps choosing a gift (sizes, phone, address, likes). No "share"
 * since 16.4: a list's address is only for the family's signed-in members, so a shared link led nowhere.
 */
defineProps<{ member: FamilyMember | OwnAccount, isOwnList: boolean, addressText: string }>()
const { translate, formatDayMonth, formatPhone } = useI18n()
const { openGiftCreation } = useGiftEditorDialog()
const { buildOwnPagePath } = useOwnPaths()
const isPhotoOpen = ref(false)
</script>

<template>
  <section class="glass grid gap-3 p-3 animate-float-in sm:gap-5 sm:p-7 md:grid-cols-[auto_minmax(0,1fr)_auto] md:items-start">
    <div class="flex items-center gap-3 md:contents">
      <button
        v-if="member.avatarUrl"
        type="button"
        class="shrink-0 rounded-full"
        :aria-label="translate('image.lightbox')"
        @click="isPhotoOpen = true"
      >
        <UserAvatar
          :name="member.name"
          :url="member.avatarUrl"
          size="xl"
        />
      </button>
      <UserAvatar
        v-else
        :name="member.name"
        size="xl"
      />
      <div class="min-w-0">
        <h1 class="title-display text-fluid-h1">
          {{ isOwnList ? translate('profile.myList') : member.name }}
        </h1>
        <p class="text-muted">
          <span v-if="member.nickname">“{{ member.nickname }}”</span>
          <span v-if="member.birthdayDay && member.birthdayMonth"> · {{ translate('profile.birthday', { date: formatDayMonth(member.birthdayDay, member.birthdayMonth) }) }}</span>
        </p>
        <div class="mt-2 flex flex-wrap gap-1.5 sm:mt-3 sm:gap-2">
          <span
            v-if="member.shirtSize"
            class="chip"
          >{{ translate('profile.shirt', { size: member.shirtSize }) }}</span>
          <span
            v-if="member.pantsSize"
            class="chip"
          >{{ translate('profile.pants', { size: member.pantsSize }) }}</span>
          <span
            v-if="member.shoeSize"
            class="chip"
          >{{ translate('profile.shoes', { size: member.shoeSize }) }}</span>
          <a
            v-if="member.phone && !isOwnList"
            :href="`tel:${member.phone}`"
            class="chip hover:bg-surface"
          >{{ translate('profile.phone', { phone: formatPhone(member.phone) }) }}</a>
        </div>
        <p
          v-if="addressText && !isOwnList"
          class="mt-2 text-sm sm:mt-3"
        >
          <span class="font-bold">{{ translate('profile.address') }}:</span> {{ addressText }}
        </p>
      </div>
    </div>
    <div class="flex flex-wrap gap-1.5 sm:gap-2 md:flex-col">
      <button
        v-if="isOwnList"
        type="button"
        class="btn btn-primary"
        @click="openGiftCreation()"
      >
        {{ translate('home.quickRequest') }}
      </button>
      <NuxtLink
        v-if="isOwnList"
        :to="buildOwnPagePath('settings')"
        class="btn btn-ghost"
      >
        {{ translate('profile.editProfile') }}
      </NuxtLink>
    </div>
    <div
      v-if="member.likes || member.dislikes"
      class="grid gap-2 sm:grid-cols-2 sm:gap-4 md:col-span-3"
    >
      <div
        v-if="member.likes"
        class="glass-soft p-3 sm:p-4"
      >
        <h2 class="label">
          {{ translate('profile.likes') }}
        </h2>
        <SafeMarkdown :text="member.likes" />
      </div>
      <div
        v-if="member.dislikes"
        class="glass-soft p-3 sm:p-4"
      >
        <h2 class="label">
          {{ translate('profile.dislikes') }}
        </h2>
        <SafeMarkdown :text="member.dislikes" />
      </div>
    </div>
    <ImageLightbox
      :open="isPhotoOpen"
      :src="member.avatarUrl"
      :alt="member.name"
      @close="isPhotoOpen = false"
    />
  </section>
</template>
