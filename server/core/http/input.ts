import type { H3Event } from 'h3'
import type { z } from 'zod'
import { isUuid } from '#shared/text/identifiers'
import { collectFieldErrors } from '#shared/validation/field-errors'
import { BadRequestError, NotFoundError, UnsupportedMediaTypeError, ValidationError } from '../errors/app-errors'
import { cleanReceivedPayload } from './received-payload'

/** Validated data or a ValidationError with per-field deferred messages. */
export function validateInput<TSchema extends z.ZodType>(schema: TSchema, data: unknown): z.output<TSchema> {
  const result = schema.safeParse(data)
  if (!result.success) throw new ValidationError(collectFieldErrors(result.error))
  return result.data
}

/** The JSON body, validated. */
export async function readValidatedJson<TSchema extends z.ZodType>(event: H3Event, schema: TSchema): Promise<z.output<TSchema>> {
  return validateInput(schema, await readJsonBody(event))
}

/** A body that may be left out: an empty request counts as {} (a body that is sent must be JSON). */
export async function readOptionalValidatedJson<TSchema extends z.ZodType>(event: H3Event, schema: TSchema): Promise<z.output<TSchema>> {
  const hasBody = Number(getRequestHeader(event, 'content-length') ?? '0') > 0 || !!getRequestHeader(event, 'transfer-encoding')
  return validateInput(schema, hasBody ? await readJsonBody(event) : {})
}

/** The JSON body (JSON content type required), cleaned before anything reads it. */
async function readJsonBody(event: H3Event): Promise<unknown> {
  const contentType = getRequestHeader(event, 'content-type') ?? ''
  if (!contentType.toLowerCase().startsWith('application/json')) throw new UnsupportedMediaTypeError('errors.jsonExpected')
  const body: unknown = await readBody(event).catch(() => {
    throw new BadRequestError('errors.badJson')
  })
  return cleanReceivedPayload(body)
}

/**
 * A PATCH body: only the fields that changed. They are merged onto the current value and the RESULT is validated
 * as a whole, so a partial change can never leave the stored value inconsistent.
 */
export async function readValidatedPatch<TValue, TSchema extends z.ZodType>(
  event: H3Event, current: TValue, merge: (changes: unknown, current: TValue) => unknown, schema: TSchema,
): Promise<z.output<TSchema>> {
  return validateInput(schema, merge(await readJsonBody(event), current))
}

export function readValidatedQuery<TSchema extends z.ZodType>(event: H3Event, schema: TSchema): z.output<TSchema> {
  return validateInput(schema, cleanReceivedPayload(getQuery(event)))
}

/** A UUID route parameter; anything else is "not found". */
export function readRouteUuid(event: H3Event, name = 'id'): string {
  const value = getRouterParam(event, name)
  if (!isUuid(value)) throw new NotFoundError()
  return value
}

/** Any route parameter matching a pattern; anything else is "not found". */
export function readRouteParameter(event: H3Event, name: string, pattern: RegExp): string {
  const value = getRouterParam(event, name) ?? ''
  if (!pattern.test(value)) throw new NotFoundError()
  return value
}
