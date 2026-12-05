/** Colour theme preferences, in the order the toggle cycles through them. */
export const THEME_PREFERENCES = ['system', 'light', 'dark'] as const
export type ThemePreference = typeof THEME_PREFERENCES[number]

/** Automatic follows the device: a computer (16.4); light a sun, dark a moon */
export const THEME_ICONS: Record<ThemePreference, string> = { system: '💻', light: '☀️', dark: '🌙' }

/** The stored preference, or "system" for anything unknown. */
export function readThemePreference(value: string): ThemePreference {
  return (THEME_PREFERENCES as readonly string[]).includes(value) ? value as ThemePreference : 'system'
}
