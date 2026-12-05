import type { AdminAccountView } from '#shared/contracts/admin'
import { PASSWORD_RESET_TTL_MINUTES } from '#shared/constants/limits'
import { PAGE_PATHS } from '#shared/constants/routes'
import type { MessageKey } from '#shared/i18n/message-types'
import type { ACCOUNT_ACTIONS } from '#shared/validation/admin-accounts'
import { readFailureMessage } from '~/utils/failure-message'
import { clearPrivateCaches } from '~/utils/site-storage'
import { useConfirmDialog } from './confirm-dialog'
import { useI18n } from './i18n'
import { useAdminMemberService } from './services'
import { useToast } from './toast'

export type MemberAction = typeof ACCOUNT_ACTIONS[number]

interface ActionTexts {
  titleKey: MessageKey
  messageKey: MessageKey
  buttonKey: MessageKey
  isDanger: boolean
  /** The reason is e-mailed to the person */
  asksReason: boolean
}

const ACTION_TEXTS: Record<MemberAction, ActionTexts> = {
  approve: { titleKey: 'admin.users.approveTitle', messageKey: 'admin.users.approveMsg', buttonKey: 'admin.users.approve', isDanger: false, asksReason: false },
  reject: { titleKey: 'admin.users.rejectTitle', messageKey: 'admin.users.rejectMsg', buttonKey: 'admin.users.reject', isDanger: true, asksReason: true },
  block: { titleKey: 'admin.users.blockTitle', messageKey: 'admin.users.blockMsg', buttonKey: 'admin.users.block', isDanger: true, asksReason: true },
  unblock: { titleKey: 'admin.users.unblockTitle', messageKey: 'admin.users.unblockMsg', buttonKey: 'admin.users.unblock', isDanger: false, asksReason: false },
  send_password_reset: { titleKey: 'admin.users.sendResetTitle', messageKey: 'admin.users.sendResetMsg', buttonKey: 'admin.users.sendReset', isDanger: false, asksReason: false },
  require_password_change: { titleKey: 'admin.users.requireTitle', messageKey: 'admin.users.requireMsg', buttonKey: 'admin.users.requireChange', isDanger: false, asksReason: false },
  revoke_sessions: { titleKey: 'admin.users.revokeTitle', messageKey: 'admin.users.revokeMsg', buttonKey: 'admin.users.revoke', isDanger: true, asksReason: false },
}

/**
 * What the admin can do to a member account, each after a confirmation: approve, reject, block, unblock, password
 * e-mails, close sessions, delete (typing the username) and act as the member. `onChanged` reloads the view.
 */
export function useMemberAdminActions(onChanged: (account: AdminAccountView | null) => Promise<void>) {
  const memberService = useAdminMemberService()
  const toast = useToast()
  const { translate } = useI18n()
  const { requestConfirmation, readConfirmationReason } = useConfirmDialog()
  const busyMemberId = ref<string | null>(null)

  function describeMember(member: AdminAccountView): string {
    return member.hasName ? `${member.username} (${member.name})` : member.username
  }

  function showFailure(error: unknown): void {
    toast.showError(readFailureMessage(error, translate('common.unknownError')))
  }

  async function applyMemberAction(member: AdminAccountView, action: MemberAction): Promise<void> {
    const texts = ACTION_TEXTS[action]
    const isConfirmed = await requestConfirmation({
      title: translate(texts.titleKey),
      message: `${describeMember(member)}\n\n${translate(texts.messageKey, { minutes: PASSWORD_RESET_TTL_MINUTES })}`,
      confirmLabel: translate(texts.buttonKey), isDanger: texts.isDanger, reasonLabel: texts.asksReason ? translate('admin.users.reason') : null,
    })
    if (!isConfirmed) return
    busyMemberId.value = member.id
    try {
      const result = await memberService.applyMemberAction(member.id, { action, reason: readConfirmationReason() || null })
      toast.showSuccess(translate('common.doneOk'))
      await onChanged(result.user)
    }
    catch (error) {
      showFailure(error)
    }
    finally {
      busyMemberId.value = null
    }
  }

  async function deleteMemberAccount(member: AdminAccountView): Promise<void> {
    const isConfirmed = await requestConfirmation({
      title: translate('admin.users.deleteTitle'), message: translate('admin.users.deleteMsg', { username: member.username }),
      confirmLabel: translate('common.delete'), isDanger: true,
      typedConfirmation: { label: translate('admin.users.deleteType', { username: member.username }), expected: member.username },
    })
    if (!isConfirmed) return
    try {
      await memberService.deleteMember(member.id)
      toast.showSuccess(translate('admin.users.deleted'))
      await onChanged(null)
    }
    catch (error) {
      showFailure(error)
    }
  }

  /** A full reload afterwards: every state of the admin's session is replaced by the member's. */
  async function impersonateMemberAccount(member: AdminAccountView): Promise<void> {
    const isConfirmed = await requestConfirmation({
      title: translate('admin.users.impersonateTitle', { username: member.username }), message: translate('admin.users.impersonateMsg'), confirmLabel: translate('admin.users.impersonateBtn'),
    })
    if (!isConfirmed) return
    try {
      await memberService.impersonateMember(member.id)
      await clearPrivateCaches()
      await navigateTo(PAGE_PATHS.home, { external: true })
    }
    catch (error) {
      showFailure(error)
    }
  }

  return { busyMemberId, applyMemberAction, deleteMemberAccount, impersonateMemberAccount }
}
