import { buildOwnPath, buildPlainOwnPath, findOwnPage, type OwnPage, type PathOwner } from '~/utils/own-paths'
import { useI18n } from './i18n'
import { useSession } from './session'
import { useSiteSettings } from './site-settings'

/** Links to the member's own pages at their own addresses (the user path template). */
export function useOwnPaths() {
  const settings = useSiteSettings()
  const { account, isImpersonating } = useSession()
  const { language } = useI18n()
  const owner = computed((): PathOwner | null => {
    const member = account.value
    if (!member || (member.role === 'admin' && !isImpersonating.value)) return null
    return { id: member.id, username: member.username, publicId: member.publicId, language: language.value }
  })

  function buildOwnPagePath(page: OwnPage): string {
    return owner.value ? buildOwnPath(settings.value.network.userPathTemplate, page, owner.value) : buildPlainOwnPath(page, null)
  }

  /** Any internal address; a plain own page becomes the owner's address. */
  function resolveOwnLink(path: string): string {
    const page = owner.value ? findOwnPage(path, owner.value.publicId) : null
    return page ? buildOwnPagePath(page) : path
  }

  return { owner, buildOwnPagePath, resolveOwnLink }
}
