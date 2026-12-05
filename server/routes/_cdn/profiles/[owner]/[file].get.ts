import { defineApiHandler } from '#server/core/http/api-handler'
import { respondWithPhoto } from '#server/modules/images/photo-response'

/** /_cdn/profiles/{owner public id}/{image}.webp (public address: <file entry>/<profiles bucket>/…). */
export default defineApiHandler(event => respondWithPhoto(event, 'profiles'))
