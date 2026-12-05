import { TUNING } from '#shared/config/tuning'
import { createDefaultPasswordPolicy, normalizePasswordPolicy, type PasswordPolicy } from '#shared/password/policy'
import { getAppConfig } from '#server/core/config/app-config'
import { getDatabase } from '#server/core/database/connection'
import { readStoredSettings, removeSetting, saveSetting } from '../settings/settings-repository'

const POLICY_SETTING_KEY = 'password_policy'
const CACHE_LIFETIME_MS = TUNING.serverModulesPasswordsPasswordPolicyService.CACHE_LIFETIME_MS

let cachedPolicy: { readAt: number, policy: PasswordPolicy, isStored: boolean } | null = null

/** The starting values from .env (what "restore defaults" goes back to). */
export function getDefaultPasswordPolicy(): PasswordPolicy {
  const config = getAppConfig()
  return createDefaultPasswordPolicy({
    lambda: config.PASSWORD_SOFTMIN_LAMBDA, minCategory: config.PASSWORD_MIN_CATEGORY, dictionaries: config.PASSWORD_DICTIONARIES,
  })
}

async function readPolicyState(): Promise<{ policy: PasswordPolicy, isStored: boolean }> {
  if (cachedPolicy && Date.now() - cachedPolicy.readAt < CACHE_LIFETIME_MS) return cachedPolicy
  const stored = (await readStoredSettings(getDatabase())).get(POLICY_SETTING_KEY)
  const defaults = getDefaultPasswordPolicy()
  cachedPolicy = {
    readAt: Date.now(),
    policy: stored === undefined ? defaults : normalizePasswordPolicy(stored, defaults),
    isStored: stored !== undefined,
  }
  return cachedPolicy
}

/** The members' policy in force: saved in the panel, else the .env values. */
export async function getPasswordPolicy(): Promise<PasswordPolicy> {
  return (await readPolicyState()).policy
}

export async function isPasswordPolicyStored(): Promise<boolean> {
  return (await readPolicyState()).isStored
}

export async function savePasswordPolicy(policy: PasswordPolicy): Promise<void> {
  await saveSetting(getDatabase(), POLICY_SETTING_KEY, normalizePasswordPolicy(policy, getDefaultPasswordPolicy()))
  cachedPolicy = null
}

/** Forgets the saved policy: the .env values apply again. */
export async function resetPasswordPolicy(): Promise<void> {
  await removeSetting(getDatabase(), POLICY_SETTING_KEY)
  cachedPolicy = null
}
