import { TUNING } from '#shared/config/tuning'
import type { FamilyMember } from '#shared/contracts/account'
import { computeDaysUntilBirthday } from '#shared/i18n/countdown'
import { useCachedLoader } from './cached-data'
import { useNow } from './clock'
import { useGiftListVersion } from './gift-dialogs'
import { useI18n } from './i18n'
import { useMemberService } from './services'
import { useSessionState } from './session-state'

export interface UpcomingBirthday {
  member: FamilyMember
  daysLeft: number
}

const BIRTHDAY_WINDOW_DAYS = TUNING.appComposablesMemberHome.BIRTHDAY_WINDOW_DAYS

/**
 * The member's home: the family and upcoming birthdays (rendered on the server, refreshed on changes). The budget
 * and the season's figures come with the summary's data (16.10.0, summary-data.ts).
 */
export function useMemberHome() {
  const memberService = useMemberService()
  const session = useSessionState()
  const now = useNow()
  const { timeZone } = useI18n()
  const { version } = useGiftListVersion()

  const familyLoader = useCachedLoader('home-family', async () => (await memberService.listFamily()).items)
  const { data: family } = useAsyncData('home-family', familyLoader.load, { default: () => [], watch: [version] })
  familyLoader.attach(family)

  const otherMembers = computed(() => family.value.filter(member => member.id !== session.value.user?.id))
  const upcomingBirthdays = computed<UpcomingBirthday[]>(() => family.value
    .filter(member => member.birthdayDay !== null && member.birthdayMonth !== null)
    .map(member => ({ member, daysLeft: computeDaysUntilBirthday(member.birthdayDay!, member.birthdayMonth!, now.value, timeZone.value) }))
    .filter(birthday => birthday.daysLeft <= BIRTHDAY_WINDOW_DAYS)
    .sort((left, right) => left.daysLeft - right.daysLeft))

  return { otherMembers, upcomingBirthdays }
}
