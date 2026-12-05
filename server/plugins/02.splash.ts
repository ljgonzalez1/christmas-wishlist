import { getLanguage } from '#shared/i18n/locale-profiles'
import { getSiteText } from '#server/core/config/site-links'
import { resolveRequestLocale } from '#server/core/i18n/request-locale'
import { escapeMarkup } from '#server/core/http/plain-page'
import { SPLASH_STYLESHEET } from '#server/modules/site-files/splash-styles'

/**
 * Splash screen of the first full page load, injected OUTSIDE the Vue app so it paints before any script runs and
 * hydration never sees it. app/plugins/00.splash.client.ts drives it; without JavaScript it is hidden at once and
 * it hides itself after 12 s if scripts fail.
 */
const SPLASH_STAR = '<svg class="ln-pre" viewBox="0 0 40 40" width="40" height="40" aria-hidden="true"><path d="M20 4l4.4 9.6L35 15l-7.6 7.2L29.2 33 20 27.8 10.8 33l1.8-10.8L5 15l10.6-1.4z" fill="#f0c050"/></svg>'

export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('render:html', (html, { event }) => {
    const path = event.path.split('?')[0] ?? '/'
    // Pages only: never the API, the files (whatever their public paths) or the e-mail web copies
    if (event.context.surface !== 'frontend' || path.startsWith('/mail/')) return
    const siteName = escapeMarkup(getSiteText(getLanguage(resolveRequestLocale(event))).name)
    html.head.push(`<style id="ln-splash-css">${SPLASH_STYLESHEET}</style>`)
    html.bodyPrepend.unshift(`<div id="ln-splash" aria-hidden="true"><div class="ln-veil"></div><div class="ln-stage"><div id="ln-splash-anim">${SPLASH_STAR}</div><p class="ln-name">${siteName}</p></div></div><noscript><style>#ln-splash{display:none!important}</style></noscript>`)
  })
})
