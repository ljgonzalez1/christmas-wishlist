import { getDatabase } from '../database/connection'
import { logger } from '../logging/logger'
import {
  findDeploymentStart, findLatestDeploymentId, listDeploymentIds, lockDeploymentHistory, readDeploymentSeed, readSchemaHash,
  saveDeploymentRecord,
} from './deployment-repository'
import { computeDeploymentId, getAppVersion, getCodeHash, setCurrentDeployment } from './deployment-identity'

/**
 * Computes this deployment's ID after migrating and records it. 16.11.1: a new deployment (an upgrade, a restart
 * with other code) no longer revokes the sessions: a token of any deployment this database has seen stays valid, so
 * an upgrade signs nobody out. Sessions still end when the signing key changes (key rotation) or the database is a
 * different one (its history does not know the token's deployment).
 */
export async function registerDeployment(): Promise<void> {
  const database = getDatabase()
  const codeHash = getCodeHash()
  const schemaHash = await readSchemaHash(database)
  const seed = await readDeploymentSeed(database)
  if (!seed) throw new Error('The deployment seed is missing (table "deployment")')
  const deploymentId = computeDeploymentId(codeHash, schemaHash, seed)
  const appVersion = getAppVersion()
  const previousId = await database.begin(async (transaction) => {
    await lockDeploymentHistory(transaction)
    const latestId = await findLatestDeploymentId(transaction)
    await saveDeploymentRecord(transaction, { deploymentId, codeHash, schemaHash, appVersion })
    return latestId
  })
  const since = await findDeploymentStart(database, deploymentId) ?? new Date()
  setCurrentDeployment({ id: deploymentId, codeHash, schemaHash, version: appVersion, since }, await listDeploymentIds(database))
  if (previousId && previousId !== deploymentId) {
    logger.info('new deployment: open sessions kept', { deploymentId, previousId })
  }
  else {
    logger.info('deployment registered', { deploymentId })
  }
}
