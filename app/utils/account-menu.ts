/**
 * The account menu's lines, in order (16.4): the person's name (not a button), then install the app (where it can
 * happen), notifications and my list (members), profile, theme, language, about and sign out.
 */
export const ACCOUNT_MENU_ENTRIES = ['install', 'notifications', 'profile', 'list', 'theme', 'language', 'about', 'signOut'] as const
export type AccountMenuEntry = typeof ACCOUNT_MENU_ENTRIES[number]

export function listAccountMenuEntries(options: { canInstall: boolean, isMember: boolean }): AccountMenuEntry[] {
  return ACCOUNT_MENU_ENTRIES.filter((entry) => {
    if (entry === 'install') return options.canInstall
    if (entry === 'notifications' || entry === 'list') return options.isMember
    return true
  })
}
