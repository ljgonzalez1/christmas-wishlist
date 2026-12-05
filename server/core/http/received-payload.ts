import { cleanRequestPayload, PayloadRejectedError } from '#shared/text/payload-sanitizer'
import { PayloadTooLargeError } from '../errors/app-errors'

/**
 * Every body and query the API reads is cleaned before validation (control and invisible characters, prototype keys;
 * secrets untouched). Oversized or too deeply nested data is answered with 413.
 */
export function cleanReceivedPayload<TValue>(value: TValue): TValue {
  try {
    return cleanRequestPayload(value)
  }
  catch (error) {
    if (error instanceof PayloadRejectedError) throw new PayloadTooLargeError('errors.payloadRejected')
    throw error
  }
}
