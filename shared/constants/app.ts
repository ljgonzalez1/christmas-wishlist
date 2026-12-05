export const APP_VERSION = '16.14.1'

/** Browser UI colour per theme (meta theme-color, manifest). */
export const THEME_COLORS = {
  light: '#0f3d2e',
  dark: '#0b1424',
} as const

/** Link-preview banner of a language (scripts/generate-social-images.mjs), 1200×630 JPEG, in the assets bucket. */
export function buildSocialImageName(language: string): string {
  return `og-${language === 'en' ? 'en' : 'es'}.jpg`
}
export const SOCIAL_IMAGE_SIZE = { width: 1200, height: 630 } as const
