/** Problems the app cannot solve by itself: what the admin's e-mail digest contains and how the queue is bounded. */
export const ALERTS = {
  /** Timestamps listed per problem in an e-mail (the count covers every occurrence). */
  timestampsPerProblem: 5,
  /** Problems described in one e-mail; the rest wait for the next one. */
  problemsPerMail: 8,
  /** Different problems waiting for an e-mail; beyond it the problem seen longest ago is dropped (rolling). */
  maxQueuedProblems: 50,
  /** Characters of technical detail per problem in an e-mail (mail servers reject very long messages). */
  technicalCharacters: 1_200,
  /** Log lines kept as the "mini log" of a problem. */
  miniLogLines: 12,
  /** Recent log lines kept in memory for mini logs. */
  recentLogLines: 60,
  /** Subject length; longer subjects are cut with "…" (some servers reject long ones). */
  subjectMaxLength: 78,
  /** How often the queue is checked for an e-mail that is due. */
  dispatchCheckMinutes: 5,
  /** After an e-mail the mail server refused (e.g. a sender it does not accept), no new try before this. */
  retryAfterFailureMinutes: 15,
  /** Resolved problems stay in Administration → System this long. */
  resolvedRetentionDays: 90,
} as const
