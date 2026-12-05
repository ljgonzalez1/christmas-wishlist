import { TUNING } from '#shared/config/tuning'
import { jwtVerify, SignJWT } from 'jose'
import { z } from 'zod'
import { JWT_PATTERN } from '#shared/text/identifiers'
import { getDeploymentId, isKnownDeployment } from '../deployment/deployment-identity'
import { getSigningKey, TOKEN_ALGORITHM, TOKEN_ISSUER } from './token-signing'

/** Single-purpose, short-lived tokens. Each purpose has its own claims, validated when the token comes back. */
const PURPOSE_CLAIM_SCHEMAS = {
  /** Finishing the sign-up after the e-mail was verified. */
  registration: z.object({ email: z.string().max(254), verificationId: z.uuid(), invitationId: z.uuid().optional() }),
  /** Approving or rejecting a new account from the admin's e-mail. */
  accountReview: z.object({ userId: z.uuid(), decision: z.enum(['approve', 'reject']) }),
  /** A session opened through the API's own host, handed to the page's host (its cookie does not reach it) */
  sessionHandoff: z.object({ sessionId: z.uuid(), userId: z.uuid() }),
}

export type TokenPurpose = keyof typeof PURPOSE_CLAIM_SCHEMAS
export type PurposeClaims<TPurpose extends TokenPurpose> = z.infer<typeof PURPOSE_CLAIM_SCHEMAS[TPurpose]>

const MAX_TOKEN_LENGTH = TUNING.serverCoreSecurityPurposeToken.MAX_TOKEN_LENGTH

export async function signPurposeToken<TPurpose extends TokenPurpose>(
  purpose: TPurpose,
  claims: PurposeClaims<TPurpose>,
  lifetimeSeconds: number,
): Promise<string> {
  // E-mailed links belong to this database's deployments, like sessions (16.11.1: an upgrade keeps them working)
  return await new SignJWT({ ...claims, pur: purpose, dep: getDeploymentId() })
    .setProtectedHeader({ alg: TOKEN_ALGORITHM, typ: 'JWT' })
    .setJti(crypto.randomUUID())
    .setIssuer(TOKEN_ISSUER)
    .setAudience(purpose)
    .setIssuedAt()
    .setExpirationTime(`${lifetimeSeconds}s`)
    .sign(getSigningKey())
}

/** The token's claims, or null when it is invalid, expired, for another purpose or from another database. */
export async function verifyPurposeToken<TPurpose extends TokenPurpose>(token: string, purpose: TPurpose): Promise<PurposeClaims<TPurpose> | null> {
  if (token.length > MAX_TOKEN_LENGTH || !JWT_PATTERN.test(token)) return null
  try {
    const { payload } = await jwtVerify(token, getSigningKey(), { issuer: TOKEN_ISSUER, audience: purpose, algorithms: [TOKEN_ALGORITHM] })
    if (payload.pur !== purpose || typeof payload.dep !== 'string' || !isKnownDeployment(payload.dep)) return null
    const parsed = PURPOSE_CLAIM_SCHEMAS[purpose].safeParse(payload)
    return parsed.success ? parsed.data as PurposeClaims<TPurpose> : null
  }
  catch {
    return null
  }
}
