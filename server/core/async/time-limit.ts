/** A timeout that names what took too long (classified as "timeout" by the alert system). */
export class TimeLimitError extends Error {
  constructor(what: string, milliseconds: number) {
    super(`${what} did not finish within ${milliseconds} ms`)
    this.name = 'TimeoutError'
  }
}

/** Resolves like the task, or rejects with TimeLimitError when it takes longer than allowed (the task is not cancelled). */
export async function runWithTimeLimit<TResult>(task: Promise<TResult>, milliseconds: number, what: string): Promise<TResult> {
  let timer: NodeJS.Timeout | undefined
  const deadline = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new TimeLimitError(what, milliseconds)), milliseconds)
    timer.unref()
  })
  try {
    return await Promise.race([task, deadline])
  }
  finally {
    clearTimeout(timer)
  }
}
