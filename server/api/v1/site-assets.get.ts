import { defineApiHandler } from '#server/core/http/api-handler'
import { listSiteAssetFingerprints } from '#server/modules/site-assets/site-asset-service'
import { buildAssetUrl } from '#server/modules/storage/file-addresses'

/** Every system file: its fingerprint (the installed app refreshes whatever changed) and its address for this page. */
export default defineApiHandler(async (event): Promise<{ files: Record<string, string>, urls: Record<string, string> }> => {
  setResponseHeader(event, 'cache-control', 'no-cache')
  const files = await listSiteAssetFingerprints()
  return { files, urls: Object.fromEntries(Object.keys(files).map(name => [name, buildAssetUrl(name)])) }
})
