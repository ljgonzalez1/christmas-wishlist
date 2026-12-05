import { NotFoundError } from '#server/core/errors/app-errors'
import { defineApiHandler } from '#server/core/http/api-handler'
import { findMailWebCopy } from '#server/modules/mail/mail-web-copy-reader'

/**
 * /mail/{token}: the browser copy of an e-mail. The token is the capability (it only appears inside that
 * e-mail); copies expire. Never indexed, never cached by shared caches, no scripts.
 */
export default defineApiHandler(async (event) => {
  const copy = await findMailWebCopy(getRouterParam(event, 'token') ?? '')
  if (!copy) throw new NotFoundError()
  setResponseHeaders(event, {
    'content-type': 'text/html; charset=utf-8', 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex, nofollow, noarchive',
    'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff',
    'content-security-policy': 'default-src \'none\'; img-src https: http: data:; style-src \'unsafe-inline\'; frame-ancestors \'none\'; base-uri \'none\'; form-action \'none\'',
  })
  return copy
})
