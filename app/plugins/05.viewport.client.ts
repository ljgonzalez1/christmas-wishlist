import { readViewportHeight, isAppleTouchDevice } from '~/utils/viewport'

const VIEWPORT_HEIGHT_VARIABLE = '--app-viewport-height'
const BASE_VIEWPORT = 'width=device-width, initial-scale=1, viewport-fit=cover'

function writeViewportHeight(): void {
  document.documentElement.style.setProperty(VIEWPORT_HEIGHT_VARIABLE, `${readViewportHeight()}px`)
}

/**
 * Keeps modals and sheets inside what is really visible: the visual viewport excludes the on-screen keyboard and
 * the browser toolbars that 100dvh may include (iOS Safari 16–26, installed apps, Android browsers).
 *
 * Apple touch devices also get `maximum-scale=1`: WebKit then never zooms into a focused field (pinch-zoom still
 * works, Apple ignores the limit for it). It is declared through the head manager, not by editing the tag: the
 * head is rewritten on navigation and title changes, and a hand-edited tag lost the limit ("after uploading the
 * photo the site no longer fits"). Android keeps the plain viewport (its browsers honour the limit for pinch-zoom).
 */
export default defineNuxtPlugin(() => {
  if (isAppleTouchDevice(navigator)) {
    useHead({ meta: [{ key: 'viewport', name: 'viewport', content: `${BASE_VIEWPORT}, maximum-scale=1` }] })
  }
  writeViewportHeight()
  const viewport = window.visualViewport
  viewport?.addEventListener('resize', writeViewportHeight, { passive: true })
  viewport?.addEventListener('scroll', writeViewportHeight, { passive: true })
  window.addEventListener('orientationchange', writeViewportHeight, { passive: true })
  window.addEventListener('resize', writeViewportHeight, { passive: true })
})
