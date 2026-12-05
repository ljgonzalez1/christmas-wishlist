/**
 * Password evaluation worker. The same script starts once per job, so every heuristic runs in its own worker,
 * off the main thread: one strength engine each (its library downloads only when its worker starts), the
 * built-in common-passwords list, the admin's list, and Pwned Passwords through the site's k-anonymity proxy.
 */
import { isEngineId } from '../../shared/password/engine-ids'
import { measureWithEngine, loadEngine } from '../../shared/password/engines/registry'
import type { CheckId, CheckResult, CheckStatus } from '../../shared/password/evaluation-types'
import { countPwnedOccurrences, PWNED_PREFIX_LENGTH } from '../../shared/password/pwned'
import { computeSha1Hex } from '../../shared/password/sha1'
import { createSortedDictionary, type SortedDictionary } from '../../shared/password/sorted-dictionary'
import type { WorkerJobKind, WorkerRequest, WorkerResponse } from '../utils/password/worker-messages'

type ListCheckId = Exclude<CheckId, 'pwned'>

/** Typed loosely on purpose: the app is compiled with the DOM lib (adding the WebWorker lib would clash). */
const workerScope = self as unknown as { postMessage: (message: WorkerResponse) => void, onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null }
const LIST_PATHS: Record<ListCheckId, string> = {
  dictionary: '/password/dictionary/built-in',
  customDictionary: '/password/dictionary/custom',
}
/** The page's API addresses, in priority order (sent with "init"); relative ones resolve against the page */
let apiBases: string[] = []

/** The first API address that answers at all (the next one when the network fails). */
async function fetchFromApi(path: string, init: RequestInit): Promise<Response> {
  let lastFailure: unknown = new Error('No API address')
  for (const base of apiBases) {
    try {
      return await fetch(`${base}${path}`, { credentials: 'include', ...init })
    }
    catch (failure) {
      lastFailure = failure
    }
  }
  throw lastFailure
}
const NOT_FOUND_STATUS = 404
const UNAVAILABLE_STATUS = 503

let jobKind: WorkerJobKind | null = null
let wordList: Promise<SortedDictionary | null> | null = null
const pwnedRanges = new Map<string, Promise<string>>()

/** null when the list does not exist on the server (the check is then off, as on the server). */
async function downloadWordList(checkId: ListCheckId): Promise<SortedDictionary | null> {
  const response = await fetchFromApi(LIST_PATHS[checkId], { cache: 'no-cache' })
  if (response.status === NOT_FOUND_STATUS || response.status === UNAVAILABLE_STATUS) return null
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return createSortedDictionary(await response.text())
}

function loadWordList(checkId: ListCheckId): Promise<SortedDictionary | null> {
  wordList ??= downloadWordList(checkId)
  wordList.catch(() => {
    wordList = null
  })
  return wordList
}

async function computeSha1(text: string): Promise<string> {
  const subtle = (globalThis.crypto as Crypto | undefined)?.subtle
  if (!subtle) return computeSha1Hex(text)
  const digest = await subtle.digest('SHA-1', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('').toUpperCase()
}

function fetchPwnedRange(prefix: string): Promise<string> {
  const cached = pwnedRanges.get(prefix)
  if (cached) return cached
  const pending = fetchFromApi(`/password/pwned/${prefix}`, {}).then(async (response) => {
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return await response.text()
  })
  pending.catch(() => pwnedRanges.delete(prefix))
  pwnedRanges.set(prefix, pending)
  return pending
}

async function checkWordList(checkId: ListCheckId, password: string): Promise<CheckStatus> {
  const list = await loadWordList(checkId)
  if (!list) return 'off'
  return list.has(password) ? 'hit' : 'clean'
}

async function runCheck(checkId: CheckId, password: string): Promise<CheckResult> {
  const startedAt = Date.now()
  try {
    if (checkId !== 'pwned') return { id: checkId, status: await checkWordList(checkId, password), elapsedMs: Date.now() - startedAt }
    const hash = await computeSha1(password)
    const breachCount = countPwnedOccurrences(await fetchPwnedRange(hash.slice(0, PWNED_PREFIX_LENGTH)), hash)
    return { id: checkId, status: breachCount > 0 ? 'hit' : 'clean', breachCount, elapsedMs: Date.now() - startedAt }
  }
  catch (error) {
    return { id: checkId, status: 'error', error: error instanceof Error ? error.message : String(error), elapsedMs: Date.now() - startedAt }
  }
}

/** Downloads the library or list right away, before the first keystroke needs it. */
function warmUp(kind: WorkerJobKind): void {
  if (isEngineId(kind)) loadEngine(kind).catch(() => {})
  else if (kind !== 'pwned') loadWordList(kind).catch(() => {})
}

async function answerRequest(request: Extract<WorkerRequest, { type: 'evaluate' }>, kind: WorkerJobKind): Promise<WorkerResponse> {
  if (isEngineId(kind)) return { type: 'result', requestId: request.requestId, engine: await measureWithEngine(kind, request.password, request.userInputs) }
  return { type: 'result', requestId: request.requestId, check: await runCheck(kind, request.password) }
}

workerScope.onmessage = async (event) => {
  const request = event.data
  if (request.type === 'init') {
    jobKind = request.kind
    apiBases = request.apiBases
    warmUp(request.kind)
    workerScope.postMessage({ type: 'ready' })
  }
  else if (jobKind) {
    workerScope.postMessage(await answerRequest(request, jobKind))
  }
}
