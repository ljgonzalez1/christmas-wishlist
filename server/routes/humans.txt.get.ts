import { sendText } from '#server/core/http/text-response'
import { buildHumansTxt } from '#server/modules/site-files/crawler-files'

/** https://humanstxt.org */
export default defineEventHandler(event => sendText(event, buildHumansTxt(), 86_400))
