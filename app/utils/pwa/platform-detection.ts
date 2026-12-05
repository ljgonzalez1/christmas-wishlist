export type PwaPlatform = 'ios' | 'ipados' | 'android' | 'windows' | 'macos' | 'linux' | 'chromeos' | 'other'
export type PwaBrowser = 'safari' | 'chrome' | 'edge' | 'firefox' | 'samsung' | 'opera' | 'other'

export interface PlatformInfo {
  platform: PwaPlatform
  browser: PwaBrowser
}

interface PatternRule<TValue> {
  pattern: RegExp
  value: TValue
}

/** First match wins: the order matters (every Chromium browser also says "Safari"). */
const PLATFORM_RULES: PatternRule<PwaPlatform>[] = [
  { pattern: /iphone|ipod/i, value: 'ios' },
  { pattern: /ipad/i, value: 'ipados' },
  { pattern: /android/i, value: 'android' },
  { pattern: /windows/i, value: 'windows' },
  { pattern: /cros/i, value: 'chromeos' },
  { pattern: /macintosh|mac os x/i, value: 'macos' },
  { pattern: /linux|x11/i, value: 'linux' },
]

const BROWSER_RULES: PatternRule<PwaBrowser>[] = [
  { pattern: /samsungbrowser/i, value: 'samsung' },
  { pattern: /edg(e|a|ios)?\//i, value: 'edge' },
  { pattern: /opr\/|opera/i, value: 'opera' },
  { pattern: /firefox|fxios/i, value: 'firefox' },
  { pattern: /chrome|crios|chromium/i, value: 'chrome' },
  { pattern: /safari/i, value: 'safari' },
]

const STANDALONE_DISPLAY_MODES = ['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay']

function matchRule<TValue>(rules: PatternRule<TValue>[], userAgent: string, fallback: TValue): TValue {
  return rules.find(rule => rule.pattern.test(userAgent))?.value ?? fallback
}

/** iPadOS reports itself as a Mac with touch support. */
function isTouchMac(userAgent: string): boolean {
  return userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1
}

export function detectPlatform(): PlatformInfo {
  const userAgent = navigator.userAgent
  const platform = isTouchMac(userAgent) ? 'ipados' : matchRule(PLATFORM_RULES, userAgent, 'other')
  return { platform, browser: matchRule(BROWSER_RULES, userAgent, 'other') }
}

/** Whether the site already runs as an installed app. */
export function isStandaloneDisplay(): boolean {
  const isIosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true
  return isIosStandalone || STANDALONE_DISPLAY_MODES.some(mode => window.matchMedia?.(`(display-mode: ${mode})`).matches)
}

/** Whether this browser can install the app at all (natively or by following steps). */
export function canInstallOn(info: PlatformInfo): boolean {
  if (info.platform === 'ios' || info.platform === 'ipados') return true
  if (info.platform === 'macos' && info.browser === 'safari') return true
  return ['samsung', 'chrome', 'edge', 'opera'].includes(info.browser)
}
