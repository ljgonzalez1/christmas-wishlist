/** Request limits enforced by the app itself (there is no proxy in front that must do it). */
export const HTTP = {
  /** JSON bodies (forms, settings…). */
  jsonBodyMaxBytes: 1_000_000,
  /** Multipart bodies (a photo or the custom password dictionary, plus form fields). */
  multipartBodyMaxBytes: 14_000_000,
  /** How long a request waits for the start-up to finish before "come back in a moment". */
  startupWaitMs: 20_000,
  /** Seconds suggested to the browser in Retry-After while starting. */
  startupRetryAfterSeconds: 5,
  /**
   * Coarse per-IP limits over a five-minute window (a whole family may share one address). 16.11.2: raised — every
   * photo has six sizes and the installed app keeps them, so 1 500 photo requests ran out in minutes and photos then
   * failed or came in their largest size; the app's own calls no longer count (api-guard).
   */
  rateWindowMs: 5 * 60_000,
  apiRequestsPerWindow: 3_000,
  mediaRequestsPerWindow: 30_000,
  siteAssetRequestsPerWindow: 6_000,
} as const
