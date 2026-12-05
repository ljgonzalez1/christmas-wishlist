/** Browser, operating system and kind of device read from a User-Agent header ("?" when unknown). A hint, not proof. */
export type DeviceKind = 'phone' | 'tablet' | 'computer' | '?'

export interface DeviceDescription {
  browser: string
  system: string
  kind: DeviceKind
}

type Rule = [RegExp, (match: RegExpMatchArray) => string]

const WINDOWS_VERSIONS: Record<string, string> = { '10.0': '10/11', '6.3': '8.1', '6.2': '8', '6.1': '7' }
const readVersion = (raw: string | undefined): string => (raw ?? '').replace(/_/g, '.')
const SYSTEM_RULES: Rule[] = [
  [/(?:iPhone|iPad|iPod).*? OS (\d+[_\d]*)/, match => `iOS / iPadOS ${readVersion(match[1])}`],
  [/iPhone|iPad/, () => 'iOS / iPadOS'],
  [/Android (\d+(?:\.\d+)?)/, match => `Android ${match[1]}`],
  [/Android/, () => 'Android'],
  [/Windows NT (\d+\.\d+)/, match => `Windows ${WINDOWS_VERSIONS[match[1] ?? ''] ?? match[1]}`],
  [/Mac OS X (\d+[_.\d]*)/, match => `macOS ${readVersion(match[1])}`],
  [/Mac OS/, () => 'macOS'],
  [/CrOS/, () => 'ChromeOS'],
  [/Linux/, () => 'Linux'],
]
/** Order matters: Edge, Opera, Samsung and the iOS browsers also say "Chrome" or "Safari" */
const BROWSER_RULES: Rule[] = [
  [/(?:Edg|EdgiOS|EdgA)\/(\d+)/, match => `Edge ${match[1]}`],
  [/OPR\/(\d+)/, match => `Opera ${match[1]}`],
  [/SamsungBrowser\/(\d+)/, match => `Samsung Internet ${match[1]}`],
  [/(?:Firefox|FxiOS)\/(\d+)/, match => `Firefox ${match[1]}`],
  [/CriOS\/(\d+)/, match => `Chrome ${match[1]}`],
  [/Chrome\/(\d+)/, match => `Chrome ${match[1]}`],
  [/Version\/(\d+(?:\.\d+)?).*Safari\//, match => `Safari ${match[1]}`],
  [/Safari\//, () => 'Safari'],
]
const UNKNOWN = '?'

function applyRules(userAgent: string, rules: Rule[]): string {
  for (const [pattern, describe] of rules) {
    const match = userAgent.match(pattern)
    if (match) return describe(match)
  }
  return UNKNOWN
}

function detectKind(userAgent: string): DeviceKind {
  if (/iPad|Tablet|Android(?!.*Mobile)/.test(userAgent)) return 'tablet'
  if (/iPhone|iPod|Mobile|Android/.test(userAgent)) return 'phone'
  return /Windows|Macintosh|X11|CrOS|Linux/.test(userAgent) ? 'computer' : UNKNOWN
}

export function describeDevice(userAgent: string): DeviceDescription {
  return { browser: applyRules(userAgent, BROWSER_RULES), system: applyRules(userAgent, SYSTEM_RULES), kind: detectKind(userAgent) }
}
