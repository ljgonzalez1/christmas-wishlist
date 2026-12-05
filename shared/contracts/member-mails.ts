import type { UserStatus } from '../constants/statuses'

/** A member the admin may write to (16.9.0) and what their own count allows now. */
export interface AdminMailRecipient {
  id: string
  username: string
  name: string
  status: UserStatus
  hasEmail: boolean
  /** Admin messages that count now, and how many more may be sent */
  used: number
  left: number
  /** When one more may be sent (ISO; null when it may now) */
  nextFreeAt: string | null
}

export interface AdminMailOverview {
  recipients: AdminMailRecipient[]
  limit: number
  windowHours: number
  blockHours: number
}

export type AdminMailOutcome = 'sent' | 'limit' | 'noEmail' | 'failed' | 'notFound'

export interface AdminMailResult {
  userId: string
  outcome: AdminMailOutcome
  nextFreeAt: string | null
}

export interface AdminMailSent {
  message: string
  results: AdminMailResult[]
}
