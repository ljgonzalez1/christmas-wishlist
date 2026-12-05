import { NotFoundError } from '#server/core/errors/app-errors'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readLogCopy } from '#server/modules/logs/log-publication-service'

/**
 * /_cdn/app/_logs/{uuid}.log or .tar.gz (public address: <file entry>/<app bucket>/_logs/…): a copy of the log the
 * admin published (Administration → System). The random uuid is the key: it is never listed, never cached, never
 * indexed and stops answering when the copy expires.
 * `?download=1` saves it instead of showing it.
 */
export default defineApiHandler(async (event) => {
  const copy = await readLogCopy(getRouterParam(event, 'file') ?? '')
  if (!copy) throw new NotFoundError()
  const isDownload = getQuery(event).download === '1' || copy.contentType === 'application/gzip'
  setResponseHeaders(event, {
    'content-type': copy.contentType, 'content-length': copy.data.length,
    'content-disposition': `${isDownload ? 'attachment' : 'inline'}; filename="${copy.downloadName}"`,
    'cache-control': 'private, no-store, max-age=0', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
    'x-robots-tag': 'noindex, nofollow, noarchive', 'content-security-policy': 'default-src \'none\'; sandbox',
  })
  return copy.data
})
