import { installTestSite } from './site-setup'

/** Vitest global setup of the integration and browser tests: a fresh stack is installed once. */
export default async function prepareTestSite(): Promise<void> {
  await installTestSite()
}
