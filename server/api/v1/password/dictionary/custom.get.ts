import { NotFoundError } from '#server/core/errors/app-errors'
import { defineApiHandler } from '#server/core/http/api-handler'
import { findCustomDictionaryContent } from '#server/modules/passwords/custom-dictionary-service'
import { getPasswordPolicy } from '#server/modules/passwords/password-policy-service'

/** The admin's list of banned passwords, for the browser's live check (only while the blocking checks are on). */
export default defineApiHandler(async (event) => {
  const record = (await getPasswordPolicy()).dictionaries ? await findCustomDictionaryContent() : null
  if (!record) throw new NotFoundError()
  const etag = `"custom-${record.sha256.slice(0, 24)}"`
  setResponseHeaders(event, {
    'content-type': 'text/plain; charset=utf-8', 'cache-control': 'private, max-age=300', 'etag': etag, 'x-content-type-options': 'nosniff',
  })
  if (getRequestHeader(event, 'if-none-match') === etag) {
    setResponseStatus(event, 304)
    return null
  }
  return record.content
})
