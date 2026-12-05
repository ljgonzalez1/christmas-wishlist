/** "Given Family", without a dangling space when the family names are optional and empty. */
export function joinPersonNames(givenNames: string | null | undefined, familyNames: string | null | undefined): string {
  return [givenNames, familyNames].map(part => part?.trim() ?? '').filter(Boolean).join(' ')
}
