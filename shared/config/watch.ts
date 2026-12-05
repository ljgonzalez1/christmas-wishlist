/**
 * Outage watches: the app watches its database; the sentinel container watches the database, the API and the pages.
 * Each watch has its OWN e-mail budget, independent from the problem digest and from every other watch.
 */
export const WATCH = {
  /** How often the app pings its database */
  appDatabaseCheckSeconds: 60,
  /** Failed checks in a row before it counts as an outage (a single blip is not mailed) */
  failuresBeforeOutage: 2,
  /** A check gives up after this long */
  probeTimeoutMs: 8_000,
  /** Per watch: e-mails per rolling day and minimum minutes between two of them */
  mailsPerDay: 24,
  minutesBetweenMails: 60,
  /** Failure timestamps listed in an outage e-mail */
  failureTimesListed: 5,
  sentinel: {
    /** How often the sentinel runs its checks */
    checkSeconds: 60,
    /** The sentinel only mails once setup finished this long ago */
    activationDelayMinutes: 30,
    /** How often the mail settings and the admin's address are copied from the database */
    contactSyncSeconds: 60,
  },
} as const
