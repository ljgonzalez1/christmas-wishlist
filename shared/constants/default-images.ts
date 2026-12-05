/**
 * Shown when a person or a gift has no photo (or it cannot be loaded): files of the assets bucket, cached offline.
 * The WebP is the SVG rasterized ONCE by the server (kept in the assets bucket, cached by the browsers); the SVG is
 * only the last fallback. Names only: their addresses depend on where the buckets are served (useAssetUrl).
 */
export const DEFAULT_AVATAR_FILES = ['avatar-default.webp', 'avatar-default.svg'] as const
export const DEFAULT_GIFT_FILES = ['gift-default.webp', 'gift-default.svg'] as const
