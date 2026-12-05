import { buildMemberPath, PAGE_PATHS } from '#shared/constants/routes'
import type { Language } from '#shared/i18n/locale-codes'
import { fillUserPrefix, matchUserPrefix, type UserPathValues } from '#shared/network/paths'

/**
 * A member's own pages can live under a prefix built from the user path template ("/me/${USERNAME}/" →
 * "/me/ana/settings"). Those addresses are served by extra routes (router.options.ts) and must carry the signed-in
 * member's own values; the plain addresses lead there.
 */
export const OWN_PAGES = ['list', 'summary', 'reservations', 'finances', 'settings'] as const
export type OwnPage = typeof OWN_PAGES[number]

/** Name of the route each own page copies, and what follows the prefix */
export const OWN_PAGE_ROUTES: Record<OwnPage, { routeName: string, suffix: string }> = {
  list: { routeName: 'members-publicId', suffix: '' },
  summary: { routeName: 'summary', suffix: '/summary' },
  reservations: { routeName: 'reservations', suffix: '/reservations' },
  finances: { routeName: 'finances', suffix: '/finances' },
  settings: { routeName: 'settings', suffix: '/settings' },
}

const PLAIN_PATHS: Record<Exclude<OwnPage, 'list'>, string> = {
  summary: PAGE_PATHS.summary, reservations: PAGE_PATHS.reservations, finances: PAGE_PATHS.finances, settings: PAGE_PATHS.settings,
}

export interface PathOwner {
  id: string
  username: string
  publicId: string
  language: Language
}

function buildOwnerValues(owner: PathOwner): UserPathValues {
  return { USERNAME: owner.username, UUID: owner.id, PUBLIC_ID: owner.publicId, LANGUAGE: owner.language }
}

/** The vue-router path of an own page's extra route (any prefix; the middleware checks its shape). */
export function buildOwnRoutePath(page: OwnPage): string {
  return `/:userPrefix(.*)${OWN_PAGE_ROUTES[page].suffix}`
}

/** The plain address of an own page (the list without a member is "/me", which leads to it). */
export function buildPlainOwnPath(page: OwnPage, ownerPublicId: string | null): string {
  if (page !== 'list') return PLAIN_PATHS[page]
  return ownerPublicId ? buildMemberPath(ownerPublicId) : PAGE_PATHS.myList
}

/** Which own page a plain address is ("/members/<own public id>" is the list), or null. */
export function findOwnPage(path: string, ownerPublicId: string): OwnPage | null {
  if (path === buildMemberPath(ownerPublicId)) return 'list'
  const match = Object.entries(PLAIN_PATHS).find(([, plainPath]) => plainPath === path)
  return match ? match[0] as OwnPage : null
}

/** The address of an own page for its owner (the plain one when the template has no prefix). */
export function buildOwnPath(template: string, page: OwnPage, owner: PathOwner): string {
  const prefix = fillUserPrefix(template, buildOwnerValues(owner))
  return prefix ? `${prefix}${OWN_PAGE_ROUTES[page].suffix}` : buildPlainOwnPath(page, owner.publicId)
}

/** Whether an address has the template's shape for that page (whose values they are is checked apart). */
export function isOwnPathShape(template: string, path: string, page: OwnPage): boolean {
  const match = matchUserPrefix(template, path)
  return match !== null && match.rest === (OWN_PAGE_ROUTES[page].suffix || '/')
}

/** The own page an extra route stands for (its meta), or null. */
export function readOwnPage(value: unknown): OwnPage | null {
  return (OWN_PAGES as readonly unknown[]).includes(value) ? value as OwnPage : null
}

export interface OwnPathRequest {
  /** Without trailing slash */
  path: string
  /** Set on the extra routes only */
  ownPage: OwnPage | null
  template: string
  /** The member browsing (or being impersonated); null for guests and the admin */
  owner: PathOwner | null
}

export type OwnPathDecision
  = | { kind: 'keep', accessPath: string }
    | { kind: 'redirect', path: string }
    | { kind: 'missing' }

/**
 * An extra route without the template's shape does not exist; an own page reached by its plain address, or by
 * someone else's values, leads to the owner's address. `accessPath` is what the access rules judge.
 */
export function decideOwnPath(request: OwnPathRequest): OwnPathDecision {
  const { path, ownPage, template, owner } = request
  if (ownPage && !isOwnPathShape(template, path, ownPage)) return { kind: 'missing' }
  const page = ownPage ?? (owner ? findOwnPage(path, owner.publicId) : null)
  if (!page || !owner) return { kind: 'keep', accessPath: ownPage ? buildPlainOwnPath(ownPage, null) : path }
  const ownPath = buildOwnPath(template, page, owner)
  return ownPath === path ? { kind: 'keep', accessPath: buildPlainOwnPath(page, owner.publicId) } : { kind: 'redirect', path: ownPath }
}
