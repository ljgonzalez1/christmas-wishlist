import type { ConnectionCheck, DatabaseConnection, InfrastructureView, KeyRotated, NetworkSettings, PanelKeyEntry, RotatableKey, StorageConnection } from '#shared/contracts/infrastructure'
import type { SiteIdentityUpdate } from '#shared/validation/admin-site'
import type { ApiClient } from '../api/api-client'

/** The admin's own password, asked again before changing where data, photos or addresses live */
interface Confirmed {
  currentPassword: string
}

export interface DatabaseUpdateRequest extends Confirmed {
  /** Empty password = keep the saved one */
  connection: DatabaseConnection
  newPassword?: string
}

export interface StorageUpdateRequest extends Confirmed {
  /** Empty secret = keep the saved one */
  connection: StorageConnection
}

export interface NetworkUpdateRequest extends Confirmed {
  network: NetworkSettings
}

export interface KeyRotationRequest extends Confirmed {
  name: RotatableKey
  /** Empty = a new random value */
  value: string
}

/** Administration → Infrastructure: what the setup chose, editable again (no saved secret is ever sent back). */
export interface AdminInfrastructureService {
  fetchInfrastructure(): Promise<InfrastructureView>
  saveNetwork(request: NetworkUpdateRequest): Promise<InfrastructureView>
  saveIdentity(identity: SiteIdentityUpdate): Promise<InfrastructureView>
  testStorage(connection: StorageConnection): Promise<ConnectionCheck>
  saveStorage(request: StorageUpdateRequest): Promise<InfrastructureView>
  testDatabase(connection: DatabaseConnection): Promise<ConnectionCheck>
  saveDatabase(request: DatabaseUpdateRequest): Promise<InfrastructureView>
  listKeys(): Promise<PanelKeyEntry[]>
  rotateKey(request: KeyRotationRequest): Promise<KeyRotated>
}

export function createAdminInfrastructureService(api: ApiClient): AdminInfrastructureService {
  return {
    fetchInfrastructure: () => api.get<InfrastructureView>('/admin/infrastructure'),
    saveNetwork: request => api.put<InfrastructureView>('/admin/infrastructure/network', request),
    saveIdentity: identity => api.put<InfrastructureView>('/admin/infrastructure/identity', identity),
    testStorage: connection => api.post<ConnectionCheck>('/admin/infrastructure/storage-test', { connection }),
    saveStorage: request => api.put<InfrastructureView>('/admin/infrastructure/storage', request),
    testDatabase: connection => api.post<ConnectionCheck>('/admin/infrastructure/database-test', { connection }),
    saveDatabase: request => api.put<InfrastructureView>('/admin/infrastructure/database', request),
    listKeys: () => api.get<PanelKeyEntry[]>('/admin/infrastructure/keys'),
    rotateKey: request => api.put<KeyRotated>('/admin/infrastructure/keys', request),
  }
}
