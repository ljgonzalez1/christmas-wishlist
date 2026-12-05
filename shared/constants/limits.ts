/** Image sides in pixels. */
/** A gift photo measures at least this on BOTH sides, whatever its proportions: the default of the admin's slider (16.10.2) */
export const GIFT_PHOTO_MIN_SIDE = 256
/** Photos are scaled to fit inside this square, stretched up to it when smaller (never cropped, never deformed) */
export const GIFT_PHOTO_MAX_SIDE = 4096
export const AVATAR_SIDE = 256

/** Upload sizes in bytes. */
export const UPLOAD_MAX_BYTES = 8_000_000
/** The file chosen on the device (16.10.2: room for photos of 8192 px and more, which the browser makes smaller) */
export const CLIENT_INPUT_MAX_BYTES = 100_000_000
export const PASSWORD_DICTIONARY_MAX_BYTES = 8_000_000

export const MAX_GIFTS_PER_USER = 200
/** Photos of one item, the main one included (the lists show only the main one) */
export const MAX_GIFT_PHOTOS = 7
export const MAX_SPLIT_PARTICIPANTS = 6

/** Sign-up e-mail check: a numeric code (one box per digit), how long it works and how often a new one may be asked. */
export const VERIFICATION_CODE_LENGTH = 6
export const VERIFICATION_TTL_MINUTES = 30
export const VERIFICATION_RESEND_SECONDS = 120

/** Lifetimes of other e-mailed codes and links. */
export const PASSWORD_RESET_TTL_MINUTES = 30
export const CHANGE_CONFIRMATION_TTL_MINUTES = 30
export const ACCOUNT_REVIEW_TTL_DAYS = 14

/** Sign-in protection: after this many failures in a row the account waits a few seconds. */
export const LOGIN_MAX_FAILURES = 5
export const LOGIN_LOCK_SECONDS = 30
