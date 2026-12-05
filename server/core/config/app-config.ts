import { envSchema, type EnvironmentVariables } from './env-schema'

/** The validated environment: only how this process runs (everything else comes from the setup). */
export type AppConfig = EnvironmentVariables

let cachedConfig: AppConfig | null = null

/**
 * Names of release 16 still understood, so its docker-compose.yml and .env keep working after an upgrade: the
 * current name wins when both are set.
 */
const RENAMED_VARIABLES: Readonly<Record<string, string>> = {
  BUNDLED_STORAGE_ENDPOINT: 'STORAGE_ENDPOINT',
  BUNDLED_STORAGE_REGION: 'STORAGE_REGION',
}

export function applyRenamedVariables(environment: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const result = { ...environment }
  for (const [oldName, newName] of Object.entries(RENAMED_VARIABLES)) {
    const value = environment[oldName]
    if (value !== undefined && value !== '' && (result[newName] === undefined || result[newName] === '')) result[newName] = value
  }
  return result
}

function parseEnvironment(): EnvironmentVariables {
  const parsed = envSchema.safeParse(applyRenamedVariables(process.env))
  if (parsed.success) return parsed.data
  const lines = parsed.error.issues.map(issue => `  - ${issue.path.join('.')}: ${issue.message}`)
  throw new Error(`Invalid configuration (.env):\n${lines.join('\n')}`)
}

/** The configuration, validated once (an invalid .env stops the start-up with every problem listed). */
export function getAppConfig(): AppConfig {
  cachedConfig ??= parseEnvironment()
  return cachedConfig
}
