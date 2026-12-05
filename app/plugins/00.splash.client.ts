import treeAnimation from '~/assets/lottie/tree.json'
import { DEFAULT_DISPLAY_PREFERENCES, decodeDisplayPreferences } from '#shared/domain/display-preferences'
import { useDisplayPreferencesCookie } from '~/composables/display-preferences'
import { APP_EVENTS } from '~/utils/app-events'
import type { LottieAnimation } from '~/utils/lottie/lottie-format'
import {
  decideSplashMotion, isFirstSplashOfVisit, MAX_WAIT_MS, QUICK_FADE_MS, startSplashTree, TREE_EXIT_MS, VEIL_FADE_MS, waitFor,
  waitForFonts, waitForWindowLoad, type SplashTree,
} from '~/utils/splash-screen'

function revealSite(root: HTMLElement, ready: { value: boolean }): void {
  root.remove()
  document.documentElement.classList.add('ln-ready')
  ready.value = true
  window.dispatchEvent(new Event(APP_EVENTS.ready))
}

function setChildStyle(root: HTMLElement, selector: string, property: string, value: string): void {
  const child = root.querySelector<HTMLElement>(selector)
  child?.style.setProperty(property, value)
}

function fadeQuickly(root: HTMLElement, onDone: () => void): void {
  root.classList.add('ln-reveal')
  setChildStyle(root, '.ln-veil', 'transition-duration', '0.3s')
  setChildStyle(root, '.ln-stage', 'opacity', '0')
  setTimeout(onDone, QUICK_FADE_MS)
}

/** Phase 2a: the tree twists away; 2b: the veil un-blurs and fades. */
function playExit(root: HTMLElement, tree: SplashTree | null, onDone: () => void): void {
  root.classList.add('ln-exit')
  setTimeout(() => {
    tree?.player.stop()
    root.querySelector('.ln-stage')?.remove()
    root.classList.add('ln-reveal')
    let isDone = false
    const finish = () => {
      if (isDone) return
      isDone = true
      onDone()
    }
    root.querySelector('.ln-veil')?.addEventListener('transitionend', (event) => {
      if ((event as TransitionEvent).propertyName === 'opacity') finish()
    })
    setTimeout(finish, VEIL_FADE_MS)
  }, TREE_EXIT_MS)
}

/**
 * Drives the splash screen injected by the server (outside the Vue app, so hydration is unaffected): intro, a
 * loading loop until the app is hydrated, fonts are ready and the window has loaded (at most 8 s), then the exit.
 * 16.11.1: the tree appears once per visit — on the first page it plays once and, if the page is still loading, holds
 * its last full frame until it is ready (no loop); later full loads (a reload, a sign-in) only fade the veil once
 * the app is hydrated, with no tree and no name.
 */
export default defineNuxtPlugin({
  name: 'ln-splash',
  enforce: 'pre',
  setup(nuxtApp) {
    const root = document.getElementById('ln-splash')
    const ready = useState('ln-ready', () => false)
    if (!root) {
      ready.value = true
      return
    }
    root.classList.add('ln-live')
    const preferences = decodeDisplayPreferences(useDisplayPreferencesCookie().value) ?? DEFAULT_DISPLAY_PREFERENCES
    const motion = decideSplashMotion(preferences)
    const isFirstOfVisit = isFirstSplashOfVisit()
    const treeHost = document.getElementById('ln-splash-anim')
    const tree = treeHost && !motion.isHidden && isFirstOfVisit ? startSplashTree(treeHost, treeAnimation as LottieAnimation, motion) : null
    // A later page of the visit: not even the server's twinkling star, nor the site's name
    if (!isFirstOfVisit) root.querySelector('.ln-stage')?.remove()
    else requestAnimationFrame(() => root.classList.add('ln-started'))

    const hydrated = new Promise<void>((resolve) => {
      nuxtApp.hooks.hookOnce('app:suspense:resolve', () => resolve())
      nuxtApp.hooks.hookOnce('app:error', () => resolve())
    })
    // Without the tree, only what changes the page's look is awaited (photos keep loading behind it)
    const loads = isFirstOfVisit ? [hydrated, waitForWindowLoad(), waitForFonts()] : [hydrated, waitForFonts()]
    const everythingLoaded = Promise.race([Promise.all(loads), waitFor(MAX_WAIT_MS)])
    void Promise.all([everythingLoaded, tree?.introDone]).then(() => {
      const finish = () => revealSite(root, ready)
      if (motion.isAnimated && tree) playExit(root, tree, finish)
      else fadeQuickly(root, finish)
    })
  },
})
