import type { ActionResult } from '#shared/contracts/common'
import type { ConnectionCheck, DatabaseConnection, KeyEntry, SetupCompleted, SetupDefaults, SetupState, StorageBuckets, StorageConnection } from '#shared/contracts/infrastructure'
import type { mailSettingsSchema } from '#shared/validation/admin-site'
import type { setupFinishSchema, setupKeysSchema } from '#shared/validation/infrastructure'
import type { z } from '#shared/validation/primitives'
import type { ApiClient } from '../api/api-client'

export type SetupMailRequest = z.input<typeof mailSettingsSchema>
export type SetupFinishRequest = z.input<typeof setupFinishSchema>
export type SetupKeysRequest = z.input<typeof setupKeysSchema>['values']

/** The first-run setup's calls (the client adds the setup code to each). */
export interface SetupService {
  readState(): Promise<SetupState>
  checkCode(code: string): Promise<{ isCorrect: true }>
  readDefaults(): Promise<SetupDefaults>
  listKeys(): Promise<KeyEntry[]>
  saveKeys(values: SetupKeysRequest): Promise<KeyEntry[]>
  testDatabase(connection: DatabaseConnection): Promise<ConnectionCheck>
  saveDatabase(connection: DatabaseConnection, newPassword: string | undefined): Promise<ConnectionCheck>
  testStorage(connection: StorageConnection, buckets: StorageBuckets): Promise<ConnectionCheck>
  saveMail(settings: SetupMailRequest): Promise<ActionResult>
  sendMailTest(to: string): Promise<ActionResult>
  finish(request: SetupFinishRequest): Promise<SetupCompleted>
}

export function createSetupService(api: ApiClient): SetupService {
  return {
    readState: () => api.get<SetupState>('/setup/state'),
    checkCode: code => api.post<{ isCorrect: true }>('/setup/code', { code }),
    readDefaults: () => api.get<SetupDefaults>('/setup/defaults'),
    listKeys: () => api.get<KeyEntry[]>('/setup/keys'),
    saveKeys: values => api.put<KeyEntry[]>('/setup/keys', { values }),
    testDatabase: connection => api.post<ConnectionCheck>('/setup/database/test', { connection }),
    saveDatabase: (connection, newPassword) => api.put<ConnectionCheck>('/setup/database', { connection, newPassword }),
    testStorage: (connection, buckets) => api.post<ConnectionCheck>('/setup/storage/test', { connection, buckets }),
    saveMail: settings => api.put<ActionResult>('/setup/mail', settings),
    sendMailTest: to => api.post<ActionResult>('/setup/mail/test', { to }),
    finish: request => api.post<SetupCompleted>('/setup/finish', request),
  }
}
