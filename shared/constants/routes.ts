/** Page paths of the app (shared by the pages, the server's e-mails and redirects). */
export const PAGE_PATHS = {
  home: '/',
  about: '/about',
  signIn: '/auth',
  createAccount: '/auth/create',
  forgotPassword: '/auth/forgot',
  resetPassword: '/auth/reset',
  /** Forced change at the next sign-in */
  newPassword: '/auth/new-password',
  /** Confirmation link of a password change */
  confirmPasswordChange: '/auth/change-password',
  confirmEmailChange: '/auth/email',
  myList: '/me',
  explore: '/explore',
  /** 16.10.0: everything of the member on one page (budget, wishes, what they give, extra gifts) */
  summary: '/summary',
  reservations: '/reservations',
  finances: '/finances',
  settings: '/settings',
  maintenance: '/maintenance',
  /** First run only */
  setup: '/setup',
  admin: '/admin',
  adminUsers: '/admin/users',
  adminGifts: '/admin/gifts',
  adminProfile: '/admin/profile',
  adminSettings: '/admin/settings',
  adminCategories: '/admin/categories',
  adminPasswords: '/admin/passwords',
  adminMail: '/admin/mail',
  adminCurrency: '/admin/currency',
  adminActivity: '/admin/activity',
  adminSystem: '/admin/system',
  adminInfrastructure: '/admin/infrastructure',
  adminBackups: '/admin/backups',
  /** 16.9.0: the admin's own e-mails to members */
  adminMemberMails: '/admin/messages',
} as const

export type SplitLinkAction = 'accept' | 'reject'

export function buildMemberPath(publicId: string): string {
  return `/members/${publicId}`
}

export function buildSplitPath(token: string, action: SplitLinkAction | null = null): string {
  return action ? `/split/${token}?action=${action}` : `/split/${token}`
}

export function buildTokenPath(path: string, token: string): string {
  return `${path}?token=${encodeURIComponent(token)}`
}

/** Links from the admin's e-mail to approve or reject a sign-up (a small server page, not the app). */
export function buildReviewPath(token: string): string {
  return `/r/${token}`
}
