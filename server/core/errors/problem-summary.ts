import { describeError } from '../logging/logger'

const MAX_PROBLEM_LENGTH = 300

/**
 * What a failed connection test tells the browser: the first line of the error, short. A remote server's full
 * answer (S3 XML, SMTP banners, stack traces) stays in the log, so the panel cannot be used to read other services.
 */
export function summarizeProblem(error: unknown): string {
  const [firstLine = ''] = describeError(error).split('\n')
  return firstLine.length > MAX_PROBLEM_LENGTH ? `${firstLine.slice(0, MAX_PROBLEM_LENGTH)}…` : firstLine
}
