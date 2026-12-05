import { sendText } from '#server/core/http/text-response'
import { buildLlmsTxt } from '#server/modules/site-files/crawler-files'

/** https://llmstxt.org: a summary when SITE_INDEXABLE=true, a refusal otherwise. */
export default defineEventHandler(event => sendText(event, buildLlmsTxt()))
