/** Window events the app uses to talk across independent parts (plugins, banners, the splash screen). */
export const APP_EVENTS = {
  /** The splash screen is gone and the site is interactive */
  ready: 'ln:ready',
  /** A request found the system unstable: the status banner refreshes at once */
  unstableSystem: 'ln:unstable',
  /** A request never reached the server (no network, timeout): the connection monitor checks at once */
  networkFailure: 'ln:network-failure',
  /** A request found the site closed for maintenance */
  maintenance: 'ln:maintenance',
  /** How long an answer took (detail: milliseconds; Infinity = it only arrived after retrying) */
  responseTime: 'ln:response-time',
  /** The connection (or the site after maintenance) is back: background copies are refreshed at once */
  connectionBack: 'ln:connection-back',
  /** A money gift or gift card was saved: its picture is being drawn by the server (lists refresh when it is ready) */
  giftArtPending: 'ln:gift-art-pending',
  /** 16.11.1: a request was refused for lack of a session: the session is asked once more before anything is forgotten */
  sessionRejected: 'ln:session-rejected',
} as const

/** Runs the callback once the splash screen is gone (immediately when it already is). */
export function runWhenSiteReady(callback: () => void): void {
  if (document.documentElement.classList.contains('ln-ready')) callback()
  else window.addEventListener(APP_EVENTS.ready, callback, { once: true })
}
