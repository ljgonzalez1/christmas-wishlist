import { buildFileUrl } from '#shared/network/file-urls'
import { useSiteSettings } from './site-settings'

/**
 * The page's own origin as the server saw it (through trusted proxies), kept in the payload: server rendering and
 * the browser then pick the same file addresses (no hydration mismatch).
 */
export function usePageOrigin(): Ref<string> {
  return useState('ln-page-origin', () => {
    if (import.meta.client) return window.location.origin
    return useRequestEvent()?.context.pageOrigin ?? useRequestURL().origin
  })
}

/**
 * Address of a file of the assets bucket ("lottie-bell.json" → "/assets/lottie-bell.json" before the setup,
 * "<file entry>/<assets bucket>/lottie-bell.json" after it). Must be called during setup.
 */
export function useAssetUrl(): (name: string) => string {
  const settings = useSiteSettings()
  const pageOrigin = usePageOrigin()
  return name => buildFileUrl('assets', name, {
    cdnEntries: settings.value.network.cdnEntries,
    buckets: settings.value.network.buckets,
    pageOrigin: pageOrigin.value,
    siteOrigin: settings.value.site.origin,
  })
}
