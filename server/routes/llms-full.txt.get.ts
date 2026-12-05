import { sendText } from '#server/core/http/text-response'
import { buildLlmsFullTxt } from '#server/modules/site-files/crawler-files'

export default defineEventHandler(event => sendText(event, buildLlmsFullTxt()))
