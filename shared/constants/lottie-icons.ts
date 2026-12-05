/** Icons drawn as tiny Lottie animations (scripts/lottie/icon-animations.mjs → /site/lottie-icon-<name>.json). */
export const LOTTIE_ICONS = [
  'gear', 'home', 'search', 'gift', 'bag', 'chart', 'users', 'tag', 'mail', 'lock', 'coin', 'note', 'pulse', 'user', 'plus', 'share',
  'trash', 'pencil', 'door', 'phone', 'globe', 'close', 'check', 'camera', 'download', 'copy', 'bell',
  // 16.10.0: the summary table
  'table',
] as const
export type LottieIconName = typeof LOTTIE_ICONS[number]
