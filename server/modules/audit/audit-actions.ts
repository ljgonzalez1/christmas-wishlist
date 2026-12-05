/** Every action recorded in the audit log. */
export const AUDIT_ACTIONS = [
  'login', 'login_failed', 'logout', 'register', 'account_approved', 'account_rejected',
  'password_change_requested', 'password_changed', 'password_reset_requested', 'password_reset',
  'email_change_requested', 'email_changed', 'email_set', 'profile_updated', 'avatar_updated', 'account_self_deleted',
  'sessions_revoked_others', 'session_revoked', 'impersonation_start', 'impersonation_stop', 'impersonation_logout',
  'gift_created', 'gift_updated', 'gift_admin_updated', 'gift_deleted', 'gift_withdrawn', 'gift_photo_updated', 'gift_reserved', 'gift_released',
  'gift_pledged', 'gift_pledge_released',
  'split_invited', 'split_cancelled', 'split_share_changed', 'split_accepted', 'split_rejected', 'giver_revealed', 'giver_hidden',
  'admin_user_created', 'admin_user_updated', 'admin_user_deleted', 'admin_user_action', 'admin_avatar_updated',
  'admin_avatar_removed', 'admin_email_changed', 'admin_username_changed', 'admin_password_changed', 'admin_profile_updated',
  'category_created', 'category_updated', 'category_deleted', 'settings_updated', 'currency_changed',
  'season_rollover', 'setup_completed', 'infrastructure_updated',
  'mail_settings_updated', 'mail_notifications_updated', 'mail_test',
  'password_policy_updated', 'password_policy_reset', 'password_dictionary_uploaded', 'password_dictionary_removed',
  'backup_started', 'backup_restore_started', 'backup_deleted', 'backup_uploaded', 'backup_schedule_updated',
  // 16.9.0
  'gift_recommendations_skipped', 'phone_duplicate_cleared', 'admin_mail_sent', 'invitation_granted', 'invitation_revoked', 'invitation_sent',
  'invitation_accepted', 'expectations_accepted', 'backup_keys_adopted',
  // 16.11.1
  'sessions_revoked_all',
] as const
export type AuditAction = typeof AUDIT_ACTIONS[number]

/** Who did it (null actor: an anonymous request, e.g. a failed sign-in). */
export interface AuditActor {
  actorId: string | null
  impersonatorId: string | null
  ip: string | null
}

export interface AuditTarget {
  type: 'user' | 'gift' | 'category' | 'split' | 'session' | 'settings' | 'backup'
  id: string
}

/** Extra facts about the action (flat JSON). */
export type AuditDetails = Record<string, string | number | boolean | null>
