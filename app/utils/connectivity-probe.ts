/** What a check of <API address>/health found. */
export type ProbeOutcome = 'up' | 'maintenance' | 'serverDown' | 'unreachable'

export interface ProbeResult {
  outcome: ProbeOutcome
  elapsedMs: number
}

/**
 * Whether the API really answers (navigator.onLine only says a network interface exists): up, closed for
 * maintenance (answered without touching the database), answering with a server error (the server's side), or not
 * reachable at all (most often the person's own network).
 */
export async function probeApi(base: string, timeoutMs: number): Promise<ProbeResult> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  const startedAt = performance.now()
  const finish = (outcome: ProbeOutcome): ProbeResult => ({ outcome, elapsedMs: Math.round(performance.now() - startedAt) })
  try {
    const response = await fetch(`${base}/health`, {
      cache: 'no-store', credentials: 'omit', signal: controller.signal, headers: { 'x-requested-with': 'lista-navidena' },
    })
    if (response.headers.get('x-ln-maintenance') === '1') return finish('maintenance')
    const body = await response.json().catch(() => null) as { maintenance?: boolean } | null
    if (body?.maintenance) return finish('maintenance')
    return finish(response.status < 500 ? 'up' : 'serverDown')
  }
  catch {
    return finish('unreachable')
  }
  finally {
    clearTimeout(timer)
  }
}

const OUTCOME_RANK: Record<ProbeOutcome, number> = { up: 3, maintenance: 2, serverDown: 1, unreachable: 0 }

/**
 * Every API address at once: the site is up when ANY of them answers (the requests use whichever works), so one
 * address the browser cannot reach never marks the site offline. The first "up" or "maintenance" ends the wait.
 */
export function probeAnyApi(bases: string[], timeoutMs: number): Promise<ProbeResult> {
  if (!bases.length) return Promise.resolve({ outcome: 'unreachable', elapsedMs: 0 })
  return new Promise((resolve) => {
    let best: ProbeResult | null = null
    let pending = bases.length
    for (const base of bases) {
      void probeApi(base, timeoutMs).then((result) => {
        if (!best || OUTCOME_RANK[result.outcome] > OUTCOME_RANK[best.outcome]) best = result
        pending--
        if (result.outcome === 'up' || result.outcome === 'maintenance' || pending === 0) resolve(best)
      })
    }
  })
}

/** Data saver, or a 2G-class link: no background downloads. */
export function isConstrainedConnection(): boolean {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean, effectiveType?: string } }).connection
  return !!connection?.saveData || /(?:^|-)2g$/.test(connection?.effectiveType ?? '')
}
