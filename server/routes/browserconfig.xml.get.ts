import { sendText } from '#server/core/http/text-response'
import { buildAssetUrl } from '#server/modules/storage/file-addresses'

/** Windows tiles (pinned site): tile image (assets bucket) and colour. */
export default defineEventHandler((event) => {
  const body = `<?xml version="1.0" encoding="utf-8"?>
<browserconfig><msapplication><tile>
  <square150x150logo src="${buildAssetUrl('mstile-150.png').replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"/>
  <TileColor>#0f3d2e</TileColor>
</tile></msapplication></browserconfig>
`
  return sendText(event, body, 86_400, 'application/xml; charset=utf-8')
})
