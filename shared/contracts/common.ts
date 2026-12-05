/** A list response. */
export interface ItemList<TItem> {
  items: TItem[]
}

export type HealthState = 'ok' | 'degraded' | 'down'
export type UnhealthyComponent = 'database' | 'storage' | null

export interface SystemHealth {
  state: HealthState
  reason: UnhealthyComponent
}

/** A confirmation to show after an action, already translated. */
export interface ActionResult {
  message: string
}

/** After changing credentials every session is closed: the client must forget its own. */
export interface CredentialChangeResult extends ActionResult {
  signedOut: boolean
}
