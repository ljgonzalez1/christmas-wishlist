import type { QueryRunner } from '#server/core/database/connection'

/** A sign-up e-mail check: a code and a link, valid a few minutes, a few attempts. */
export interface VerificationRecord {
  id: string
  email: string
  codeHash: string
  attempts: number
  locale: string | null
  /** False when the address was accepted without a code (admin setting) */
  proven: boolean
}

export interface NewVerification {
  id: string
  email: string
  codeHash: string
  tokenHash: string
  instanceId: string | null
  locale: string | null
  lifetimeMinutes: number
  proven: boolean
}

export async function expireOpenVerifications(runner: QueryRunner, email: string): Promise<void> {
  await runner`UPDATE email_verifications SET expires_at = now() WHERE email = ${email} AND consumed_at IS NULL AND expires_at > now()`
}

export async function insertVerification(runner: QueryRunner, verification: NewVerification): Promise<void> {
  await runner`
    INSERT INTO email_verifications (id, email, code_hash, token_hash, instance_id, locale, proven, expires_at)
    VALUES (${verification.id}, ${verification.email}, ${verification.codeHash}, ${verification.tokenHash}, ${verification.instanceId},
            ${verification.locale}, ${verification.proven}, now() + make_interval(mins => ${verification.lifetimeMinutes}))`
}

export async function findOpenVerificationByToken(runner: QueryRunner, tokenHash: string): Promise<VerificationRecord | null> {
  const [row] = await runner<VerificationRecord[]>`
    SELECT id, email, code_hash, attempts, locale, proven FROM email_verifications
     WHERE token_hash = ${tokenHash} AND consumed_at IS NULL AND expires_at > now()`
  return row ?? null
}

export async function findLatestOpenVerification(runner: QueryRunner, email: string): Promise<VerificationRecord | null> {
  const [row] = await runner<VerificationRecord[]>`
    SELECT id, email, code_hash, attempts, locale, proven FROM email_verifications
     WHERE email = ${email} AND consumed_at IS NULL AND expires_at > now() ORDER BY created_at DESC LIMIT 1`
  return row ?? null
}

export async function countFailedAttempt(runner: QueryRunner, verificationId: string): Promise<void> {
  await runner`UPDATE email_verifications SET attempts = attempts + 1 WHERE id = ${verificationId}`
}

export async function markVerified(runner: QueryRunner, verificationId: string): Promise<void> {
  await runner`UPDATE email_verifications SET verified_at = COALESCE(verified_at, now()) WHERE id = ${verificationId}`
}

/** A verified, unused check for this address, locked until the transaction ends. */
export async function findVerifiedVerification(runner: QueryRunner, verificationId: string, email: string): Promise<VerificationRecord | null> {
  const [row] = await runner<VerificationRecord[]>`
    SELECT id, email, code_hash, attempts, locale, proven FROM email_verifications
     WHERE id = ${verificationId} AND email = ${email} AND verified_at IS NOT NULL AND consumed_at IS NULL
     FOR UPDATE`
  return row ?? null
}

export async function markConsumed(runner: QueryRunner, verificationId: string): Promise<void> {
  await runner`UPDATE email_verifications SET consumed_at = now() WHERE id = ${verificationId}`
}
