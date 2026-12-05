import type { z } from '#shared/validation/primitives'
import { useFormErrors } from './form-errors'

/**
 * The life of a form that saves: clear the old messages, check the values with the shared schema (per-field messages
 * when they are wrong), send them once at a time, and turn a refused save into messages. The caller decides what to
 * do with the answer (store it, show a notice, refresh).
 */
export function useSchemaForm() {
  const errors = useFormErrors()
  const isSaving = ref(false)

  /** Values already checked (or with nothing to check): only the sending part. */
  async function submitPrepared(send: () => Promise<void>): Promise<void> {
    if (isSaving.value) return
    isSaving.value = true
    try {
      await send()
    }
    catch (error) {
      errors.showFailure(error)
    }
    finally {
      isSaving.value = false
    }
  }

  async function submitValidated<TSchema extends z.ZodType>(schema: TSchema, input: unknown, send: (data: z.output<TSchema>) => Promise<void>): Promise<void> {
    errors.clearErrors()
    const parsed = schema.safeParse(input)
    if (!parsed.success) return errors.showValidationErrors(parsed.error)
    await submitPrepared(() => send(parsed.data))
  }

  return { errors, isSaving, submitValidated, submitPrepared }
}
