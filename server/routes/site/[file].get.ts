import { findSiteAssetEtag } from '#server/modules/site-assets/site-asset-service'
import { buildAssetUrl } from '#server/modules/storage/file-addresses'

/**
 * /site/{name}: where release 16 served the site files. Web copies of e-mails sent before the upgrade (kept for
 * MAIL_WEBVIEW_DAYS) and apps installed with 16 still point here, so a file of the assets bucket is redirected to its
 * address now. Temporary (302): the file addresses can change in Administration → Infrastructure.
 */
export default defineEventHandler(async (event) => {
  const name = getRouterParam(event, 'file') ?? ''
  if (!(await findSiteAssetEtag(name))) throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  setResponseHeader(event, 'cache-control', 'public, max-age=3600')
  return sendRedirect(event, buildAssetUrl(name, 'page'), 302)
})
