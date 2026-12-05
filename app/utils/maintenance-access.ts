/**
 * Maintenance closes the site to members, not to the admin (16.4.1): while the page is read-only because of
 * maintenance, signing in (only the admin's succeeds: the server decides) and signing out still reach the server.
 * Offline, nothing is sent.
 */
const OPEN_DURING_MAINTENANCE = ['/auth/login', '/auth/logout', '/auth/closing', '/auth/handoff', '/auth/keepalive'] as const

export function isOpenDuringMaintenance(path: string): boolean {
  const bare = path.split('?')[0] ?? ''
  return (OPEN_DURING_MAINTENANCE as readonly string[]).includes(bare)
}
