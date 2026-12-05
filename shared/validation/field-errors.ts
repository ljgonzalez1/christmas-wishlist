import type { z } from 'zod'

/** { "field.path": first deferred message } from a zod error. */
export function collectFieldErrors(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {}
  for (const issue of error.issues) {
    const field = issue.path.join('.') || '_'
    fieldErrors[field] ??= issue.message
  }
  return fieldErrors
}
