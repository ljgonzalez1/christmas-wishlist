import { sendText } from '#server/core/http/text-response'
import { buildAiTxt } from '#server/modules/site-files/crawler-files'

/** https://site.spawning.ai/spawning-ai-txt: allowed only when SITE_INDEXABLE=true. */
export default defineEventHandler(event => sendText(event, buildAiTxt(), 86_400))
