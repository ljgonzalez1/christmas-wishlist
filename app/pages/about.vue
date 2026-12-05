<script setup lang="ts">
import { PAGE_PATHS } from '#shared/constants/routes'
import type { MessageKey } from '#shared/i18n/message-types'
import { useI18n } from '~/composables/i18n'
import { useSession } from '~/composables/session'
import { useSiteSettings } from '~/composables/site-settings'

/** Public "About" page: what the site is, privacy, accessibility, technology and credits. */
definePageMeta({ layout: false })

interface AboutSection {
  animation: string
  isLooping: boolean
  titleKey: MessageKey
  paragraphKeys: MessageKey[]
}

const ABOUT_SECTIONS: AboutSection[] = [
  { animation: 'gift', isLooping: false, titleKey: 'about.whatTitle', paragraphKeys: ['about.what1', 'about.what2'] },
  { animation: 'heart', isLooping: false, titleKey: 'about.privacyTitle', paragraphKeys: ['about.privacy1', 'about.privacy2'] },
  { animation: 'snowflake', isLooping: true, titleKey: 'about.a11yTitle', paragraphKeys: ['about.a11y1', 'about.a11y2'] },
  { animation: 'tree', isLooping: true, titleKey: 'about.techTitle', paragraphKeys: ['about.tech1', 'about.tech2'] },
]

const { translate, language, siteName } = useI18n()
const { isMember } = useSession()
const settings = useSiteSettings()
const description = computed(() => settings.value.site.description[language.value] || translate('meta.appDescription'))
useHead(() => ({ title: translate('about.title', { name: siteName.value }) }))
</script>

<template>
  <NuxtLayout :name="isMember ? 'default' : 'landing'">
    <div class="mx-auto grid w-full max-w-4xl gap-3 sm:gap-6">
      <section class="glass grid justify-items-center gap-2 px-3 py-5 text-center sm:gap-3 sm:px-5 sm:py-8">
        <AppLogo class="size-14 sm:size-16" />
        <h1 class="title-display text-fluid-h1">
          {{ translate('about.title', { name: siteName }) }}
        </h1>
        <p class="max-w-prose text-muted sm:text-lg">
          {{ description }}
        </p>
      </section>
      <div class="ln-stagger grid gap-3 md:grid-cols-2 md:gap-4">
        <section
          v-for="section in ABOUT_SECTIONS"
          :key="section.titleKey"
          class="card grid content-start gap-2 sm:gap-3"
        >
          <div class="flex items-center gap-3">
            <LottiePlayer
              :name="section.animation"
              :loop="section.isLooping"
              :segment="section.animation === 'tree' ? 'loading' : undefined"
              class="size-10 shrink-0 sm:size-12"
            />
            <h2 class="section-title">
              {{ translate(section.titleKey) }}
            </h2>
          </div>
          <p
            v-for="paragraphKey in section.paragraphKeys"
            :key="paragraphKey"
            class="text-muted"
          >
            {{ translate(paragraphKey) }}
          </p>
        </section>
      </div>
      <section class="card grid gap-2 text-center">
        <p class="font-semibold">
          {{ translate('about.credits') }}
        </p>
        <p class="text-sm text-muted">
          {{ translate('about.thirdParty') }}
        </p>
      </section>
      <div class="text-center">
        <NuxtLink
          :to="PAGE_PATHS.home"
          class="btn btn-ghost"
        >
          {{ translate('common.goHome') }}
        </NuxtLink>
      </div>
    </div>
  </NuxtLayout>
</template>
