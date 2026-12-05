import { NotFoundError } from '#server/core/errors/app-errors'
import { defineApiHandler } from '#server/core/http/api-handler'
import { sendText } from '#server/core/http/text-response'
import { isSiteIndexable } from '#server/modules/site-files/public-pages'
import { buildSitemap } from '#server/modules/site-files/sitemap'

/** Only when SITE_INDEXABLE=true. */
export default defineApiHandler(async (event) => {
  if (!isSiteIndexable()) throw new NotFoundError()
  return sendText(event, buildSitemap(), 3600, 'application/xml; charset=utf-8')
})
