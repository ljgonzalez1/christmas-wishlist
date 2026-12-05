/**
 * The first-run setup, one screen per step. The region comes first, so every later screen (the code included) is in
 * the administrator's language; the database comes before anything else is saved in it, mail after it.
 */
export const SETUP_STEPS = [
  'locale', 'code', 'language', 'keys', 'database', 'admin', 'frontend', 'api', 'storage', 'mail', 'mailTest', 'proxies', 'cors', 'paths',
  'access', 'review',
] as const
export type SetupStep = typeof SETUP_STEPS[number]

/** The steps shown: the mail test only when mail can be sent. */
export function listSetupSteps(isMailDisabled: boolean): SetupStep[] {
  return SETUP_STEPS.filter(step => step !== 'mailTest' || !isMailDisabled)
}

/** Where a field the server refused at the last step is edited. */
const STEP_BY_FINISH_FIELD: Readonly<Record<string, SetupStep>> = {
  'locale': 'locale', 'locale.defaultLocale': 'language', 'locale.defaultLanguage': 'language', 'locale.timeZone': 'language',
  'administrator': 'admin', 'storage': 'storage', 'access': 'access',
  'network.frontendOrigins': 'frontend', 'network.apiEntries': 'api', 'network.cdnEntries': 'storage', 'buckets': 'storage',
  'buckets.assets': 'storage', 'buckets.profiles': 'storage', 'buckets.gifts': 'storage', 'buckets.app': 'storage', 'network.trustedProxies': 'proxies', 'network.cookieDomain': 'proxies', 'network.corsOrigins': 'cors',
  'network.corsMode': 'cors', 'network.userPathTemplate': 'paths',
}

export function findSetupStepOfField(field: string): SetupStep | null {
  const [first, second] = field.split('.')
  return STEP_BY_FINISH_FIELD[`${first}.${second}`] ?? STEP_BY_FINISH_FIELD[first ?? ''] ?? null
}
