/**
 * Display and accessibility preferences. They live per device in the `ln-a11y` cookie (the server renders the same
 * classes the browser hydrates) and, for members, in the account as the default for new devices.
 * motion: auto = animate unless the OS asks to reduce motion; on; reduced = short subtle transitions; off.
 */
export const MOTION_MODES = ['auto', 'on', 'reduced', 'off'] as const
export type MotionMode = typeof MOTION_MODES[number]
export const TEXT_SCALES = [0.85, 1, 1.15, 1.3, 1.45, 1.6] as const
export const DISPLAY_PREFERENCES_COOKIE = 'ln-a11y'

export interface DisplayPreferences {
  motion: MotionMode
  /** Text size multiplier (0.85–1.6) */
  textScale: number
  contrast: 'normal' | 'high'
  readingFont: boolean
  readingSpacing: boolean
  /** Frosted-glass surfaces (off = solid, cheaper on low-end devices) */
  glass: boolean
}

export const DEFAULT_DISPLAY_PREFERENCES: DisplayPreferences = { motion: 'auto', textScale: 1, contrast: 'normal', readingFont: false, readingSpacing: false, glass: true }

function clampTextScale(scale: number): number {
  return Number.isFinite(scale) ? Math.min(1.6, Math.max(0.85, Math.round(scale * 100) / 100)) : 1
}

function isMotionMode(value: unknown): value is MotionMode {
  return typeof value === 'string' && (MOTION_MODES as readonly string[]).includes(value)
}

/** Valid preferences from anything (cookie, stored JSON); unknown values take the defaults. */
export function normalizeDisplayPreferences(raw: unknown): DisplayPreferences {
  const source = raw && typeof raw === 'object' ? raw as Partial<Record<keyof DisplayPreferences, unknown>> : {}
  const defaults = DEFAULT_DISPLAY_PREFERENCES
  return {
    motion: isMotionMode(source.motion) ? source.motion : defaults.motion,
    textScale: typeof source.textScale === 'number' ? clampTextScale(source.textScale) : defaults.textScale,
    contrast: source.contrast === 'high' ? 'high' : 'normal',
    readingFont: typeof source.readingFont === 'boolean' ? source.readingFont : defaults.readingFont,
    readingSpacing: typeof source.readingSpacing === 'boolean' ? source.readingSpacing : defaults.readingSpacing,
    glass: typeof source.glass === 'boolean' ? source.glass : defaults.glass,
  }
}

const encodeFlag = (enabled: boolean) => (enabled ? '1' : '0')

/** Compact cookie value: "m:auto|t:1.15|c:high|f:1|s:0|g:1". */
export function encodeDisplayPreferences(preferences: DisplayPreferences): string {
  const { motion, textScale, contrast, readingFont, readingSpacing, glass } = preferences
  return `m:${motion}|t:${textScale}|c:${contrast}|f:${encodeFlag(readingFont)}|s:${encodeFlag(readingSpacing)}|g:${encodeFlag(glass)}`
}

function readFlag(value: string | undefined): boolean | undefined {
  return value === undefined ? undefined : value === '1'
}

/** Preferences from the cookie value; null when absent or malformed. */
export function decodeDisplayPreferences(cookie: string | null | undefined): DisplayPreferences | null {
  if (!cookie || cookie.length > 120) return null
  const entries = new Map(cookie.split('|').map(part => part.split(':') as [string, string]).filter(pair => pair.length === 2))
  if (!entries.size) return null
  const textScale = entries.get('t')
  return normalizeDisplayPreferences({
    motion: entries.get('m'),
    textScale: textScale ? Number(textScale) : undefined,
    contrast: entries.get('c'),
    readingFont: readFlag(entries.get('f')),
    readingSpacing: readFlag(entries.get('s')),
    glass: readFlag(entries.get('g')),
  })
}

/** Classes for <html> (identical on server and client). */
export function buildDisplayClasses(preferences: DisplayPreferences): string {
  return [
    `motion-${preferences.motion}`,
    preferences.contrast === 'high' ? 'contrast-high' : '',
    preferences.readingFont ? 'reading-font' : '',
    preferences.readingSpacing ? 'reading-spacing' : '',
    preferences.glass ? '' : 'no-glass',
  ].filter(Boolean).join(' ')
}
