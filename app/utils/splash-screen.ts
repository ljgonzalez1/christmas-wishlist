import { TUNING } from '#shared/config/tuning'
import type { DisplayPreferences } from '#shared/domain/display-preferences'
import type { LottieAnimation } from './lottie/lottie-format'
import { LottiePlayback } from './lottie/lottie-playback'
import { buildScene } from './lottie/lottie-scene'
import { readStoredValue, writeStoredValue } from './site-storage'

/** Kept when a new deployment clears this tab's storage (utils/deployment-watcher), so its reload shows no tree */
export const SPLASH_SEEN_KEY = 'ln-splash-seen'
const FALLBACK_LOADING_SEGMENT = { from: 60, to: 120 }
export const TREE_EXIT_MS = TUNING.appUtilsSplashScreen.TREE_EXIT_MS
export const VEIL_FADE_MS = TUNING.appUtilsSplashScreen.VEIL_FADE_MS
export const QUICK_FADE_MS = TUNING.appUtilsSplashScreen.QUICK_FADE_MS
export const MAX_WAIT_MS = TUNING.appUtilsSplashScreen.MAX_WAIT_MS

export interface SplashMotion {
  /** Full animation (intro + loop + exit) */
  isAnimated: boolean
  /** Motion "off": no tree at all */
  isHidden: boolean
}

export function decideSplashMotion(preferences: DisplayPreferences): SplashMotion {
  const systemReducesMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  const isAnimated = preferences.motion === 'on' || (preferences.motion === 'auto' && !systemReducesMotion)
  return { isAnimated, isHidden: preferences.motion === 'off' }
}

/** 16.11.1: the tree is shown on the first page of a visit only (reloads and later full loads show no tree). */
export function isFirstSplashOfVisit(): boolean {
  const isFirst = readStoredValue('session', SPLASH_SEEN_KEY) !== '1'
  writeStoredValue('session', SPLASH_SEEN_KEY, '1')
  return isFirst
}

/** A full visit to the home page that plays the first-visit animation again (end of the sign-up). */
export function restartWithWelcome(): void {
  writeStoredValue('session', SPLASH_SEEN_KEY, '0')
  window.location.assign('/')
}

/** A running splash tree; `introDone` resolves when the intro (if any) is over. */
export interface SplashTree {
  player: LottiePlayback
  introDone: Promise<void>
}

/**
 * Mounts the tree and starts it (first page of a visit only): a still frame without motion, otherwise the intro and
 * then the twinkle ONCE. 16.11.1: nothing loops — while the page is still loading, the tree holds its last full
 * frame (just before the exit makes it disappear) until the page is ready. Returns the handle of what it started.
 */
export function startSplashTree(host: HTMLElement, animation: LottieAnimation, motion: SplashMotion): SplashTree {
  const scene = buildScene(animation)
  host.replaceChildren(scene.svg)
  const player = new LottiePlayback(scene)
  const loading = player.findSegment('loading') ?? FALLBACK_LOADING_SEGMENT
  const holdFrame = loading.to - 1
  if (!motion.isAnimated) {
    player.showFrame(holdFrame)
    return { player, introDone: Promise.resolve() }
  }
  const introDone = new Promise<void>((resolve) => {
    player.play({ from: 0, to: loading.from, onComplete: () => {
      resolve()
      // Played once and held on its last frame (a non-looping play stops there)
      player.play({ from: loading.from, to: holdFrame })
    } })
  })
  return { player, introDone }
}

export function waitForWindowLoad(): Promise<void> {
  if (document.readyState === 'complete') return Promise.resolve()
  return new Promise(resolve => window.addEventListener('load', () => resolve(), { once: true }))
}

export function waitForFonts(): Promise<void> {
  const fonts = (document as Document & { fonts?: { ready: Promise<unknown> } }).fonts
  return fonts ? fonts.ready.then(() => undefined) : Promise.resolve()
}

export function waitFor(milliseconds: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, milliseconds))
}
