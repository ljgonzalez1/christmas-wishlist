import type { ProblemKind } from '../domain/problem-kinds'
import type { MailTemplate, MailTransport } from '../constants/mail'
import type { CurrencyCode } from '../i18n/currencies'
import type { OwnAccount } from './account'
import type { SystemHealth } from './common'
import type { LogFilesInfo } from './logs'

export type { LogCopyView, LogFileView, LogFilesInfo, ProblemLogView, SystemAlertDetail } from './logs'

/** An account as the admin sees it. */
export interface AdminAccountView extends OwnAccount {
  createdByAdmin: boolean
  blockedAt: string | null
  blockReason: string | null
  adminNotes: string | null
  approvedAt: string | null
  lastLoginAt: string | null
  lockedUntil: string | null
  failedLogins: number
  giftCount: number
}

export interface AccountCounts {
  pending: number
  active: number
  blocked: number
}

export interface GiftCounts {
  total: number
  reserved: number
  totalValue: number
}

export interface AdminStats {
  users: AccountCounts
  gifts: GiftCounts
  splits: number
  mailFailedLast7Days: number
  imageBytes: number
}

export interface DatabaseStatus {
  up: boolean
  version: string | null
  sizeBytes: number | null
}

/** Disk usage of one watched volume (photos, logs, database…). */
export interface VolumeUsage {
  name: string
  path: string
  totalBytes: number
  usedBytes: number
  percent: number
}

export interface StorageStatus {
  up: boolean
  volumes: VolumeUsage[]
}

export interface DeploymentInfo {
  id: string
  codeHash: string
  schemaHash: string
  firstSeenAt: string | null
}

/** A problem the app could not solve by itself (open or already dealt with): the admin's log. */
export interface SystemAlertView {
  fingerprint: string
  kind: ProblemKind
  summary: string
  occurrences: number
  firstSeenAt: string
  lastSeenAt: string
  resolvedAt: string | null
}

export interface AdminSystemInfo {
  status: SystemHealth
  alerts: SystemAlertView[]
  database: DatabaseStatus
  storage: StorageStatus
  deployment: DeploymentInfo
  version: string
  uptimeSeconds: number
  logs: LogFilesInfo
}

export type SmtpSecurity = 'starttls' | 'tls' | 'none'

export interface MailSettingsView {
  transport: MailTransport
  host: string
  port: number
  security: SmtpSecurity
  user: string | null
  hasPassword: boolean
  hasApiKey: boolean
  fromName: string
  fromAddress: string
  defaultFromAddress: string
  /** The "open in the browser" link: on/off and another address for it ('' = the site's) */
  webViewEnabled: boolean
  webViewBaseUrl: string
  /** The address every link of the e-mails uses; not public = localhost, a private IP… */
  linkOrigin: string
  isLinkOriginPublic: boolean
  enabled: Record<MailTemplate, boolean>
  mandatory: MailTemplate[]
}

export interface CurrencyQuote {
  from: CurrencyCode
  to: CurrencyCode
  rate: number
  source: string
  date: string
}

export interface CurrencyChangeRecord {
  id: string
  from: CurrencyCode
  to: CurrencyCode
  rate: number
  source: string | null
  converted: number
  createdAt: string
}

/** Administration → Currency. */
export interface CurrencyOverview {
  currency: CurrencyCode
  history: CurrencyChangeRecord[]
}

export interface AuditEntry {
  id: string
  action: string
  actorUsername: string | null
  impersonatorUsername: string | null
  targetType: string | null
  targetId: string | null
  ip: string | null
  createdAt: string
}

export type MailDeliveryStatus = 'sent' | 'failed' | 'logged' | 'skipped'

export interface MailLogEntry {
  id: string
  template: MailTemplate
  recipient: string | null
  subject: string
  status: MailDeliveryStatus
  error: string | null
  /** The Message-ID it left with (Gmail finds it with rfc822msgid:…), or the SMTP2GO API's id */
  messageId: string | null
  createdAt: string
}

export interface MemberAccountSaved {
  user: AdminAccountView
  /** Any e-mail or password change signs the member out everywhere */
  signedOut: boolean
}

export interface MemberActionResult {
  /** null when the action deleted the account (rejecting a request) */
  user: AdminAccountView | null
}

export interface AdminPasswordChanged {
  signedOut: true
  message: string
  /** Policy checks the new password breaks (only the admin may keep such a password) */
  warnings: string[]
}

export interface MailSettingsSaved {
  message: string
  /** Why the SMTP server could not be reached with the new settings (saved anyway) */
  warning: string | null
}

/** Who gives whose money or gift card and how much (admin only). */
export interface MoneyGivingRow {
  kind: 'money' | 'giftcard'
  giftId: string
  giftName: string | null
  recipientName: string
  recipientPublicId: string
  giverName: string
  giverPublicId: string
  amount: number
  at: string
}
