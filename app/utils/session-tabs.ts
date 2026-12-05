/**
 * The open pages of a session without "keep me signed in": each tab that opened the session or joined it while
 * another page was open carries a mark in its sessionStorage (kept across reloads of that tab, never copied to a new
 * one), and the tabs answer each other on a BroadcastChannel.
 */
export const TAB_MARK_KEY = 'ln-session-tab'
const CHANNEL_NAME = 'ln-session-tabs'
export const TAB_MESSAGES = { anyone: 'anyone', here: 'here', closing: 'closing', signedOut: 'signed-out' } as const

/** 16.11.1: the other tabs of this browser follow a sign-out at once (the session cookie is shared by them). */
export function announceSignOutToTabs(): void {
  const channel = openSessionChannel()
  channel?.postMessage(TAB_MESSAGES.signedOut)
  channel?.close()
}

export function markTabOfSession(): void {
  try {
    sessionStorage.setItem(TAB_MARK_KEY, '1')
  }
  catch {
    // Storage blocked (private mode): the server's own rules still end the session
  }
}

export function forgetTabOfSession(): void {
  try {
    sessionStorage.removeItem(TAB_MARK_KEY)
  }
  catch {
    // Nothing was stored
  }
}

/** A tab without storage counts as marked (nothing could be kept, so nothing proves it was closed). */
export function isTabOfSession(): boolean {
  try {
    return sessionStorage.getItem(TAB_MARK_KEY) === '1'
  }
  catch {
    return true
  }
}

export function openSessionChannel(): BroadcastChannel | null {
  return typeof BroadcastChannel === 'function' ? new BroadcastChannel(CHANNEL_NAME) : null
}

/** Whether another open tab of the site answers within the wait (a browser without channels: assume one does). */
export function askForOtherTabs(channel: BroadcastChannel | null, waitMs: number): Promise<boolean> {
  if (!channel) return Promise.resolve(true)
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => finish(false), waitMs)
    function finish(isAnswered: boolean): void {
      window.clearTimeout(timer)
      channel?.removeEventListener('message', listen)
      resolve(isAnswered)
    }
    function listen(event: MessageEvent<unknown>): void {
      if (event.data === TAB_MESSAGES.here) finish(true)
    }
    channel.addEventListener('message', listen)
    channel.postMessage(TAB_MESSAGES.anyone)
  })
}
