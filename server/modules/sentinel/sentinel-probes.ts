import { describeError } from '#server/core/logging/logger'
import { INTERNAL_CALL_HEADER } from '#shared/network/internal-paths'
import { findKey } from '#server/core/config/keys-store'
import type { ProbeOutcome } from '../watch/outage-watch'
import { fetchForProbe, type HttpAnswer } from './http-probe'
import type { WatchedRoute } from './sentinel-routes'

/** The API and the pages count as up when AT LEAST ONE route answers like the app. */
type AnswerCheck = (answer: HttpAnswer) => string | null

interface RouteResult {
  route: WatchedRoute
  problem: string | null
}

const isLivenessAnswer: AnswerCheck = (answer) => {
  if (answer.status !== 200) return `HTTP ${answer.status}`
  return answer.bodyStart.includes('"alive":true') ? null : 'unexpected answer (not this app?)'
}

const isPageAnswer: AnswerCheck = (answer) => {
  if (answer.status >= 300 && answer.status < 400) return null
  if (answer.status !== 200) return `HTTP ${answer.status}`
  return answer.contentType.includes('text/html') ? null : `unexpected content type ${answer.contentType}`
}

async function checkRoute(route: WatchedRoute, accept: string, check: AnswerCheck): Promise<RouteResult> {
  try {
    // The internal route's API check calls the internal path: only the app's own key opens it (from the keys volume)
    const key = route.isInternal ? findKey('INTERNAL_CALL_KEY') : null
    const answer = await fetchForProbe(route.probeUrl, { hostHeader: route.hostHeader, accept, headers: key ? { [INTERNAL_CALL_HEADER]: key } : undefined })
    return { route, problem: check(answer) }
  }
  catch (error) {
    return { route, problem: describeError(error) }
  }
}

function summarizeRoutes(results: RouteResult[]): ProbeOutcome {
  const lines = results.map(result => `${result.route.label} (${result.route.probeUrl.href}): ${result.problem ?? 'OK'}`)
  return { isHealthy: results.some(result => result.problem === null), technical: lines.join('\n') }
}

export async function probeApi(routes: WatchedRoute[]): Promise<ProbeOutcome> {
  return summarizeRoutes(await Promise.all(routes.map(route => checkRoute(route, 'application/json', isLivenessAnswer))))
}

export async function probePages(routes: WatchedRoute[]): Promise<ProbeOutcome> {
  return summarizeRoutes(await Promise.all(routes.map(route => checkRoute(route, 'text/html', isPageAnswer))))
}
