import { defineApiHandler } from '#server/core/http/api-handler'
import { respondWithPhoto } from '#server/modules/images/photo-response'

/** /_cdn/gifts/{owner public id}/{image}.webp (public address: <file entry>/<gifts bucket>/…). */
export default defineApiHandler(event => respondWithPhoto(event, 'gifts'))
