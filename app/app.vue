<script setup lang="ts">
import { TUNING } from '#shared/config/tuning'
import { buildSocialImageName, THEME_COLORS } from '#shared/constants/app'
import { buildDisplayClasses } from '#shared/domain/display-preferences'
import { buildFileUrl } from '#shared/network/file-urls'
import fontUrl from '~/assets/site/mountains-of-christmas-bold.woff2?url'
import { useAssetUrl } from '~/composables/asset-urls'
import { useDisplayPreferences } from '~/composables/display-preferences'
import { useI18n } from '~/composables/i18n'
import { useSideMenuOpen } from '~/composables/navigation'
import { useSessionState } from '~/composables/session-state'
import { useSiteSettings } from '~/composables/site-settings'

/**
 * Root. <html lang>, the display-preference classes, title, description, robots, Open Graph and theme-color all
 * come from state resolved on the SERVER (cookies, headers, settings), so <head> and <body> match in SSR and on
 * the client. With the automatic theme two theme-color tags follow the system; a manual theme gets one tag.
 */
const { translate, locale, language, localeProfile, siteName } = useI18n()
const colorMode = useColorMode()
const settings = useSiteSettings()
const route = useRoute()
const displayPreferences = useDisplayPreferences()
const isSideMenuOpen = useSideMenuOpen()
const session = useSessionState()
/** Stability problems are the admin's concern (members get short connection notices instead) */
const isAdminSession = computed(() => session.value.user?.role === 'admin' || !!session.value.impersonator)
const SHORT_NAME_MAX_LENGTH = TUNING.appApp.SHORT_NAME_MAX_LENGTH
const SYSTEM_THEMES = ['light', 'dark'] as const

const siteDescription = computed(() => settings.value.site.description[language.value] || translate('meta.appDescription'))
const assetUrl = useAssetUrl()
/** Crawlers need absolute URLs: the banner's address in the assets bucket, written out from the canonical origin */
const socialImage = computed(() => buildFileUrl('assets', buildSocialImageName(language.value), {
  cdnEntries: settings.value.network.cdnEntries, buckets: settings.value.network.buckets, pageOrigin: null, siteOrigin: settings.value.site.origin,
}))
/** 16.11.0: while the admin is signed in, every icon (tab, Apple, the app to install) carries a small gear */
const isAdminSignedIn = computed(() => session.value.user?.role === 'admin')
/** The admin's versions of the root icons of nuxt.config (same keys: they replace them) */
const adminRootIcons = computed(() => (isAdminSignedIn.value
  ? [
      { key: 'favicon-ico', rel: 'icon' as const, href: assetUrl('admin-icon-32.png'), type: 'image/png', sizes: '48x48' },
      { key: 'favicon-svg', rel: 'icon' as const, href: assetUrl('admin-favicon.svg'), type: 'image/svg+xml' },
      { key: 'favicon-png', rel: 'icon' as const, href: assetUrl('admin-favicon.png'), type: 'image/png', sizes: '96x96' },
      { key: 'apple-touch-180', rel: 'apple-touch-icon' as const, href: assetUrl('admin-apple-touch-icon.png'), sizes: '180x180' },
      { key: 'manifest', rel: 'manifest' as const, href: '/manifest.webmanifest?variant=admin' },
    ]
  : []))
/** Icons kept in the assets bucket (the root aliases /favicon.* and /apple-touch-icon.png are in nuxt.config) */
const iconLinks = computed(() => {
  const prefix = isAdminSignedIn.value ? 'admin-' : ''
  return [
    { key: 'icon-32', rel: 'icon' as const, href: assetUrl(`${prefix}icon-32.png`), type: 'image/png', sizes: '32x32' },
    { key: 'apple-touch-167', rel: 'apple-touch-icon' as const, href: assetUrl(`${prefix}apple-touch-icon-167.png`), sizes: '167x167' },
    { key: 'apple-touch-152', rel: 'apple-touch-icon' as const, href: assetUrl(`${prefix}apple-touch-icon-152.png`), sizes: '152x152' },
    { key: 'mask-icon', rel: 'mask-icon' as const, href: assetUrl('safari-pinned-tab.svg'), color: '#b3122e' },
    { key: 'font-preload', rel: 'preload' as const, href: fontUrl, as: 'font' as const, type: 'font/woff2', crossorigin: '' as const },
    ...adminRootIcons.value,
  ]
})
// 16.11.1: indexable or not, and AI crawlers on their own switch
const robotsContent = computed(() => {
  if (!settings.value.site.indexable) return 'noindex, nofollow, noarchive, nosnippet, noimageindex, noai, noimageai'
  return settings.value.site.allowAi ? 'index, follow, max-image-preview:large' : 'index, follow, max-image-preview:large, noai, noimageai'
})
const themeColorTags = computed(() => {
  const preference = colorMode.preference
  if (preference === 'light' || preference === 'dark') return [{ key: 'theme-color', name: 'theme-color', content: THEME_COLORS[preference] }]
  return SYSTEM_THEMES.map(theme => ({ key: `theme-color-${theme}`, name: 'theme-color', content: THEME_COLORS[theme], media: `(prefers-color-scheme: ${theme})` }))
})

useHead(() => ({
  htmlAttrs: {
    lang: localeProfile.value.bcp47,
    class: buildDisplayClasses(displayPreferences.value),
    style: displayPreferences.value.textScale === 1 ? undefined : `--text-scale:${displayPreferences.value.textScale}`,
  },
  titleTemplate: (title?: string) => (title ? `${title} · ${siteName.value}` : siteName.value),
  link: iconLinks.value,
  meta: [
    ...themeColorTags.value,
    { key: 'description', name: 'description', content: siteDescription.value },
    { key: 'application-name', name: 'application-name', content: siteName.value },
    { key: 'apple-mobile-web-app-title', name: 'apple-mobile-web-app-title', content: siteName.value.length <= SHORT_NAME_MAX_LENGTH ? siteName.value : translate('meta.appShort') },
    { key: 'robots', name: 'robots', content: robotsContent.value },
    { key: 'msapplication-TileColor', name: 'msapplication-TileColor', content: THEME_COLORS.light },
    { key: 'msapplication-config', name: 'msapplication-config', content: '/browserconfig.xml' },
  ],
}))
useSeoMeta({
  ogSiteName: () => siteName.value,
  ogTitle: () => siteName.value,
  ogDescription: () => siteDescription.value,
  ogLocale: () => locale.value,
  ogImage: () => socialImage.value,
  ogImageSecureUrl: () => (socialImage.value.startsWith('https:') ? socialImage.value : undefined),
  ogUrl: () => `${settings.value.site.origin}${route.path}`,
  ogImageAlt: () => translate('meta.ogAlt'),
  twitterTitle: () => siteName.value,
  twitterDescription: () => siteDescription.value,
  twitterImage: () => socialImage.value,
  twitterImageAlt: () => translate('meta.ogAlt'),
})
</script>

<template>
  <div>
    <a
      href="#main"
      class="btn btn-primary btn-sm fixed left-3 top-3 z-[80] -translate-y-24 focus:translate-y-0"
    >{{ translate('nav.skipToContent') }}</a>
    <NuxtLoadingIndicator
      color="#e8b02a"
      :height="3"
    />
    <AppBackground />
    <ClientOnly>
      <ConnectivityBanner />
      <ConnectivityToasts />
    </ClientOnly>
    <SystemStatusBanner v-if="isAdminSession" />
    <div class="relative z-[1]">
      <NuxtLayout>
        <NuxtPage />
      </NuxtLayout>
    </div>
    <ToastHost />
    <ConfirmHost />
    <AppDrawer
      v-model="isSideMenuOpen"
      :label="translate('nav.menu')"
    >
      <SiteMenu @close="isSideMenuOpen = false" />
    </AppDrawer>
    <ClientOnly>
      <ClickParticles />
      <InstallModal />
      <InstallHint />
      <PushPrompt />
      <ExpectationsNotice />
    </ClientOnly>
  </div>
</template>
