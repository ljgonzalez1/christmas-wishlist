/** Password policy limits and defaults (the admin changes the policy itself in Administration → Passwords). */
export const PASSWORDS = {
  /** Technical maximum that no policy can lift. */
  technicalMaxLength: 255,
  defaultMinimumLength: 12,
  defaultMaximumLength: 15,
  /** Largest minimum the admin can ask for. */
  lengthMinimumMax: 128,
  classMinimumMax: 32,
  defaultClassMinimum: 2,
  /** Typed characters named in "X is not allowed" at most. */
  forbiddenCharactersShown: 5,
  /** Soft-minimum λ: slider range and default (higher = the weakest engine dominates more). */
  lambda: { min: 0.005, max: 0.5, step: 0.005, default: 0.05 },
  /** Engine weight slider range. */
  weight: { min: 0.05, max: 3, step: 0.05 },
  /** The browser evaluates the strength at most this often while typing. */
  evaluationIntervalMs: 1_000,
} as const
