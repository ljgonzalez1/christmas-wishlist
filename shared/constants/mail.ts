/** E-mail templates. "Mandatory" ones cannot be disabled (security or an essential flow). */
export const MAIL_TEMPLATES = [
  'verify_email', 'already_registered', 'request_received', 'admin_new_request', 'account_approved', 'account_rejected',
  'account_blocked', 'account_unblocked', 'account_deleted', 'password_reset', 'password_reset_admin', 'password_change_confirm',
  'password_changed', 'email_change_new', 'email_change_old', 'email_changed', 'email_changed_admin', 'split_invite',
  'split_response', 'split_cancelled', 'currency_changed', 'test', 'account_created', 'reservation_released', 'system_alert',
  // 16.9.0: the admin's own messages, the add-options reminder and a member's invitation
  'admin_message', 'options_reminder', 'invitation',
] as const
export type MailTemplate = typeof MAIL_TEMPLATES[number]

export const MANDATORY_MAIL_TEMPLATES: readonly MailTemplate[] = [
  'verify_email', 'password_reset', 'password_reset_admin', 'password_change_confirm', 'email_change_new', 'email_change_old',
  'split_invite', 'test', 'system_alert', 'admin_message', 'invitation',
]
export const TEMPLATES_OFF_BY_DEFAULT: readonly MailTemplate[] = ['currency_changed']

export const MAIL_TRANSPORTS = ['smtp', 'smtp2go-api', 'log', 'disabled'] as const
export type MailTransport = typeof MAIL_TRANSPORTS[number]
