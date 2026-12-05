/** "example.com" from a product link (empty when it is not a valid URL). */
export function readLinkHost(url: string | null | undefined): string {
  if (!url) return ''
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  }
  catch {
    return ''
  }
}
