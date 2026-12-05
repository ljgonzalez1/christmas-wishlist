import type { SignInResult } from '#shared/contracts/account'
import { loginSchema } from '#shared/validation/auth'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { requireAuthentication } from '#server/modules/auth/access-guards'
import { signIn } from '#server/modules/auth/login-service'
import { buildSignInResult, createBearerToken, createSessionHandoff, wantsBearerToken } from '#server/modules/auth/session-queries'

/** Sign in with username or e-mail. API clients may ask for a bearer token (x-token-mode: bearer). */
export default defineApiHandler(async (event): Promise<SignInResult> => {
  const body = await readValidatedJson(event, loginSchema)
  const outcome = await signIn(event, { login: body.login, password: body.password, remember: body.remember === true })
  const auth = await requireAuthentication(event, { allowPendingPasswordChange: true })
  const isBearer = wantsBearerToken(event)
  return buildSignInResult(auth, isBearer ? await createBearerToken(auth) : null, outcome.isFirstSignIn, isBearer ? null : await createSessionHandoff(auth))
})
