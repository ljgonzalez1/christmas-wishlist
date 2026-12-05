/**
 * Every WebP the app writes is lossy at 87 %: uploaded gift photos and avatars, the default picture, the money and
 * gift card pictures, the photos prepared in the browser before upload and the site's own images (scripts/).
 * Change it here; the server, the browser and the build scripts all read this file.
 */
export const WEBP = {
  /** sharp's quality (1–100) */
  quality: 87,
  /** The browser's canvas encoder takes 0–1 */
  browserQuality: 0.87,
  /** Pictures with transparent edges keep an exact alpha channel (the colors are still lossy at `quality`) */
  alphaQuality: 100,
  /** sharp's CPU effort (0–6): 4 is its default balance of size and time */
  effort: 4,
  smartSubsample: true,
} as const

/** sharp's `.webp()` options for every picture the server writes. */
export const SHARP_WEBP_OPTIONS = {
  quality: WEBP.quality,
  alphaQuality: WEBP.alphaQuality,
  effort: WEBP.effort,
  smartSubsample: WEBP.smartSubsample,
  lossless: false,
  nearLossless: false,
} as const
