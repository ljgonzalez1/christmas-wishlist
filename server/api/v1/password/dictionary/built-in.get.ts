import { createReadStream, statSync } from 'node:fs'
import { NotFoundError } from '#server/core/errors/app-errors'
import { defineApiHandler } from '#server/core/http/api-handler'
import { getBuiltInDictionaryFile } from '#server/modules/passwords/built-in-dictionary'
import { getPasswordPolicy } from '#server/modules/passwords/password-policy-service'

/**
 * The 1M common-passwords list for the browser's dictionary worker (only while the blocking checks are on):
 * one sorted, lowercased text file, pre-compressed with gzip when the browser accepts it.
 */
export default defineApiHandler(async (event) => {
  const file = getBuiltInDictionaryFile()
  if (!(await getPasswordPolicy()).dictionaries || !file.available) throw new NotFoundError()
  const etag = `"pw1m-${file.bytes.toString(36)}-${Math.floor(file.modifiedAtMs).toString(36)}"`
  // Appended to the CORS layer's "Origin" (the API may answer pages of other hosts)
  appendResponseHeader(event, 'vary', 'accept-encoding')
  setResponseHeaders(event, {
    'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=86400', 'etag': etag, 'x-content-type-options': 'nosniff',
  })
  if (getRequestHeader(event, 'if-none-match') === etag) {
    setResponseStatus(event, 304)
    return null
  }
  const acceptsGzip = /\bgzip\b/.test(getRequestHeader(event, 'accept-encoding') ?? '')
  if (acceptsGzip && file.compressedPath) {
    setResponseHeaders(event, { 'content-encoding': 'gzip', 'content-length': statSync(file.compressedPath).size })
    return sendStream(event, createReadStream(file.compressedPath))
  }
  setResponseHeader(event, 'content-length', file.bytes)
  return sendStream(event, createReadStream(file.path))
})
