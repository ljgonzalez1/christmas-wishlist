/**
 * A page address must never carry credentials: a form sent before its page could take over (an old cached page, a
 * browser without JavaScript, a bookmark of such an address) would put "?username=…&password=…" in the address bar,
 * the history and every proxy log. Such a page request is answered with a redirect to the same address without
 * those values (and the log never shows them: server/core/logging/redact). Every form of the site posts its body
 * (method="post"), so this only catches what something else produced.
 */
const CREDENTIAL_KEYS = new Set(['password', 'passwd', 'pass', 'pwd', 'new-password', 'current-password', 'confirm-password', 'username', 'login'])

export default defineEventHandler((event) => {
  if (event.method !== 'GET' && event.method !== 'HEAD') return
  if (event.context.surface !== 'frontend') return
  const url = event.node.req.url ?? '/'
  const queryStart = url.indexOf('?')
  if (queryStart === -1) return
  const query = new URLSearchParams(url.slice(queryStart + 1))
  const keys = [...query.keys()]
  if (!keys.some(key => CREDENTIAL_KEYS.has(key.toLowerCase()))) return
  for (const key of keys) if (CREDENTIAL_KEYS.has(key.toLowerCase())) query.delete(key)
  const rest = query.toString()
  setResponseHeader(event, 'cache-control', 'no-store')
  setResponseHeader(event, 'referrer-policy', 'no-referrer')
  return sendRedirect(event, `${url.slice(0, queryStart)}${rest ? `?${rest}` : ''}`, 303)
})
