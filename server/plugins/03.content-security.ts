import type { H3Event } from 'h3'
import { extendContentSecurityPolicy } from '#server/core/http/content-security'
import { getNetworkSettings } from '#server/modules/infrastructure/network-settings-service'

/** Pages may call every API address and show every photo address of the network settings (see content-security). */
function extendPagePolicy(event: H3Event): void {
  // A streamed or already finished answer: its headers are gone (only pages carry this policy anyway)
  if (event.node.res.headersSent) return
  const policy = getResponseHeader(event, 'content-security-policy')
  if (typeof policy !== 'string' || !policy.includes('connect-src')) return
  setResponseHeader(event, 'content-security-policy', extendContentSecurityPolicy(policy, getNetworkSettings()))
}

export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('beforeResponse', (event: H3Event) => extendPagePolicy(event))
})
