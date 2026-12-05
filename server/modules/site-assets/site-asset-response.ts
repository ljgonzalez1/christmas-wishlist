import type { H3Event } from 'h3'
import { NotFoundError } from '#server/core/errors/app-errors'
import { convertToHttpError } from '#server/core/http/api-handler'
import { findSiteAssetEtag, readSiteAsset } from './site-asset-service'

const CACHE_CONTROL = 'public, max-age=604800, stale-while-revalidate=86400'

async function respondWithAsset(event: H3Event, name: string): Promise<Buffer | ''> {
  const etag = await findSiteAssetEtag(name)
  if (!etag) throw new NotFoundError()
  setResponseHeaders(event, {
    'cache-control': CACHE_CONTROL, 'etag': `"${etag}"`, 'x-content-type-options': 'nosniff',
    'content-security-policy': 'default-src \'none\'; style-src \'unsafe-inline\'; sandbox', 'cross-origin-resource-policy': 'cross-origin',
  })
  if (getRequestHeader(event, 'if-none-match') === `"${etag}"`) {
    setResponseStatus(event, 304)
    return ''
  }
  const asset = await readSiteAsset(name)
  if (!asset) throw new NotFoundError()
  setResponseHeaders(event, { 'content-type': asset.contentType, 'content-length': asset.data.length })
  return asset.data
}

/** Serves a site asset with long caching (also behind root aliases such as /favicon.ico). */
export async function serveSiteAsset(event: H3Event, name: string): Promise<Buffer | ''> {
  try {
    return await respondWithAsset(event, name)
  }
  catch (error) {
    throw convertToHttpError(event, error)
  }
}
