import { isApiError } from '~/services/api/api-error'

const UNKNOWN_FAILURE_STATUS = 500

/**
 * Loader wrapper for useAsyncData: a failure becomes an error that survives the SSR payload unchanged (status and
 * the already translated message of the API; nothing technical), so the server and the browser render the same.
 */
export async function loadPageData<TData>(load: () => Promise<TData>): Promise<TData> {
  try {
    return await load()
  }
  catch (error) {
    const status = isApiError(error) && error.status > 0 ? error.status : UNKNOWN_FAILURE_STATUS
    throw createError({ statusCode: status, message: isApiError(error) ? error.message : '' })
  }
}

/** The message of a failed page load (see loadPageData), or the fallback. */
export function readLoadFailureMessage(error: { message?: string } | null | undefined, fallback: string): string {
  return error?.message || fallback
}
