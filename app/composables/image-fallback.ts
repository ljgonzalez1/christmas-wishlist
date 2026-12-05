import { isSafeImageSource } from '#shared/text/url'

/**
 * An image that falls back to a default picture when there is no address, the address is not one the app serves
 * images from, or loading fails (a broken photo never shows as a broken frame). The defaults are tried in order
 * (the picture rasterized once by the server, then its SVG); the last one never fails over again.
 */
export function useImageFallback(readSource: () => string | null | undefined, fallbackPaths: string | readonly string[]) {
  const fallbacks = typeof fallbackPaths === 'string' ? [fallbackPaths] : [...fallbackPaths]
  const failures = ref(0)
  const requested = computed(() => {
    const candidate = readSource()
    return candidate && isSafeImageSource(candidate) ? candidate : null
  })
  const candidates = computed(() => (requested.value ? [requested.value, ...fallbacks] : fallbacks))
  const isPlaceholder = computed(() => !requested.value || failures.value > 0)
  const source = computed(() => candidates.value[Math.min(failures.value, candidates.value.length - 1)] ?? fallbacks[0] ?? '')

  watch(requested, () => {
    failures.value = 0
  })

  function markFailed(): void {
    if (failures.value < candidates.value.length - 1) failures.value++
  }

  return { source, isPlaceholder, markFailed }
}
