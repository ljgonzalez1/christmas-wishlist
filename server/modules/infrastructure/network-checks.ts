import type { NetworkSettings, StorageBuckets } from '#shared/contracts/infrastructure'
import { describeNetworkProblems, findNetworkProblems, type NetworkProblem } from '#shared/network/network-problems'
import { listConfiguredSegments } from '#shared/network/path-claims'
import type { QueryRunner } from '#server/core/database/connection'
import { ValidationError } from '#server/core/errors/app-errors'
import { findUsernamesAmong } from '../accounts/account-repository'
import { getSetupModeNetwork } from './network-defaults'
import { listBuildSegments } from './reserved-segments'

/**
 * Before any network settings are saved (setup or panel): the address checks (shared/network/network-problems,
 * with the build's own paths), and that no member already has a name the new paths would reserve: a member
 * called "api" keeps "/api" from becoming the API's path while that account exists.
 */
export async function findNetworkSaveProblems(runner: QueryRunner | null, network: NetworkSettings, buckets: StorageBuckets): Promise<NetworkProblem[]> {
  const problems = findNetworkProblems(network, buckets, listBuildSegments())
  if (problems.length || !runner) return problems
  const segments = listConfiguredSegments(network, buckets)
  const takenNames = await findUsernamesAmong(runner, segments)
  for (const name of takenNames) {
    const isApiPath = network.apiEntries.some(entry => entry === `/${name}` || entry.startsWith(`/${name}/`))
    problems.push({ field: isApiPath ? 'apiEntries' : 'cdnEntries', index: null, code: 'memberNameTaken', detail: name })
  }
  return problems
}

/** Throws a 422 with one message per field (network.apiEntries, buckets.gifts…). */
export async function assertNetworkSavable(runner: QueryRunner | null, network: NetworkSettings, buckets: StorageBuckets): Promise<void> {
  const problems = await findNetworkSaveProblems(runner, network, buckets)
  if (problems.length) throw new ValidationError(describeNetworkProblems(problems))
}

/**
 * .env's addresses as they answer before the setup (the API at API_ENTRIES, the buckets at the root of every
 * host): a clash there (API_ENTRIES=/assets, a bucket called like a page…) is reported at start-up.
 */
export function findStartupNetworkProblems(buckets: StorageBuckets): NetworkProblem[] {
  return findNetworkProblems(getSetupModeNetwork(), buckets, listBuildSegments())
}
