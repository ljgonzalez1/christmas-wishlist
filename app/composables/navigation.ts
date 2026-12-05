import type { Ref } from 'vue'
import { PAGE_PATHS } from '#shared/constants/routes'
import type { LottieIconName } from '#shared/constants/lottie-icons'
import type { MessageKey } from '#shared/i18n/message-types'
import { useBudgetMarker, type BudgetMarker } from './budget-status'
import { useI18n } from './i18n'
import { useOwnPaths } from './own-paths'

/** A navigation entry shared by the header, the side drawer and the bottom bar (one source of truth). */
export interface NavigationLink {
  to: string
  label: string
  /** Decorative animated icon (plays when tapped) */
  icon: LottieIconName
  /** Active only on that exact path (not on sub-pages) */
  isExact: boolean
  /** A status dot next to the label (the budget on "Reservations") */
  marker: BudgetMarker | null
}

interface LinkDefinition {
  to: string
  labelKey: MessageKey
  icon: LottieIconName
  isExact?: boolean
  marker?: BudgetMarker | null
}

const ADMIN_LINKS: LinkDefinition[] = [
  { to: PAGE_PATHS.admin, labelKey: 'admin.nav.dashboard', icon: 'home', isExact: true },
  { to: PAGE_PATHS.adminUsers, labelKey: 'admin.nav.users', icon: 'users' },
  { to: PAGE_PATHS.adminGifts, labelKey: 'admin.nav.gifts', icon: 'gift' },
  { to: PAGE_PATHS.adminCategories, labelKey: 'admin.nav.categories', icon: 'tag' },
  { to: PAGE_PATHS.adminMail, labelKey: 'admin.nav.mail', icon: 'mail' },
  { to: PAGE_PATHS.adminMemberMails, labelKey: 'admin.nav.memberMails', icon: 'note' },
  { to: PAGE_PATHS.adminSettings, labelKey: 'admin.nav.settings', icon: 'gear' },
  { to: PAGE_PATHS.adminPasswords, labelKey: 'admin.nav.passwords', icon: 'lock' },
  { to: PAGE_PATHS.adminCurrency, labelKey: 'admin.nav.currency', icon: 'coin' },
  { to: PAGE_PATHS.adminActivity, labelKey: 'admin.nav.activity', icon: 'note' },
  { to: PAGE_PATHS.adminSystem, labelKey: 'admin.nav.system', icon: 'pulse' },
  { to: PAGE_PATHS.adminInfrastructure, labelKey: 'admin.nav.infrastructure', icon: 'globe' },
  { to: PAGE_PATHS.adminBackups, labelKey: 'admin.nav.backups', icon: 'download' },
  { to: PAGE_PATHS.adminProfile, labelKey: 'admin.nav.profile', icon: 'user' },
]

/** Open state of the side drawer (any menu button can open it). */
export function useSideMenuOpen(): Ref<boolean> {
  return useState<boolean>('ln-drawer-open', () => false)
}

export function useNavigationLinks() {
  const { translate } = useI18n()
  const route = useRoute()
  const { buildOwnPagePath } = useOwnPaths()
  const budgetMarker = useBudgetMarker()

  const buildLinks = (definitions: LinkDefinition[]): NavigationLink[] => definitions.map(definition => ({
    to: definition.to, label: translate(definition.labelKey), icon: definition.icon, isExact: definition.isExact ?? false, marker: definition.marker ?? null,
  }))

  // The own list is the prefix of the other own pages: only active on itself
  const memberLinks = computed(() => buildLinks([
    { to: PAGE_PATHS.home, labelKey: 'nav.home', icon: 'home', isExact: true },
    // 16.10.0: the simple version of everything, between the home page and Explore
    { to: buildOwnPagePath('summary'), labelKey: 'nav.summary', icon: 'table' },
    { to: PAGE_PATHS.explore, labelKey: 'nav.explore', icon: 'search' },
    { to: buildOwnPagePath('list'), labelKey: 'nav.myList', icon: 'gift', isExact: true },
    { to: buildOwnPagePath('reservations'), labelKey: 'nav.reservations', icon: 'bag', marker: budgetMarker.value },
    { to: buildOwnPagePath('finances'), labelKey: 'nav.finances', icon: 'chart' },
  ]))
  const memberExtraLinks = computed(() => buildLinks([{ to: buildOwnPagePath('settings'), labelKey: 'nav.settings', icon: 'gear' }]))
  const adminLinks = computed(() => buildLinks(ADMIN_LINKS))

  function isLinkActive(link: Pick<NavigationLink, 'to' | 'isExact'>): boolean {
    if (link.isExact) return route.path === link.to
    return route.path === link.to || route.path.startsWith(`${link.to}/`)
  }

  return { memberLinks, memberExtraLinks, adminLinks, isLinkActive, budgetMarker }
}
