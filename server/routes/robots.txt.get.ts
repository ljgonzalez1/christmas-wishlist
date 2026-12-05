import { sendText } from '#server/core/http/text-response'
import { buildRobotsTxt } from '#server/modules/site-files/crawler-files'

/** Everything closed unless SITE_INDEXABLE=true (then the public pages and the sitemap). */
export default defineEventHandler(event => sendText(event, buildRobotsTxt(), 86_400))
