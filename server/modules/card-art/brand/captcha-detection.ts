import type { FetchedResource } from './safe-fetch'

/**
 * Whether the site answered with a wall instead of its page (Cloudflare, reCAPTCHA, hCaptcha, Turnstile,
 * DataDome, PerimeterX, Imperva, Akamai, AWS WAF): then nothing is taken from it and the card stays generic. A
 * captcha widget or a bot-detection script inside a normal page (a newsletter form, Cloudflare's script on every
 * page) is not a wall: an answer without an error must also be nearly empty and say nothing about itself.
 */
const WALL_TITLES = /<title>\s*(?:just a moment|attention required|un momento|access denied|pardon our interruption|robot check|security check|verify you are human|ddos-guard)/i
const WALL_MARKERS = /cf-chl|cf_chl_opt|challenge-platform|captcha-delivery\.com|px-captcha|_incapsula_resource|awswaf|ak_bmsc_challenge|perimeterx/i
const CAPTCHA_WIDGETS = /g-recaptcha|recaptcha\/api|h-captcha|hcaptcha\.com|challenges\.cloudflare\.com\/turnstile|data-sitekey/i
const CHALLENGE_STATUSES = new Set([401, 403, 429, 503])
/** Below this much visible text, a page with a captcha widget is the captcha */
const NEARLY_EMPTY_TEXT = 1500

function measureVisibleText(html: string): number {
  return html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/gi, ' ').replace(/\s+/g, ' ').trim().length
}

/** A real page says who it is (Open Graph, icons, structured data); a challenge page does not. */
const PAGE_IDENTITY = /<meta[^>]+property=["']og:|<link[^>]+rel=["'][^"']*icon|application\/ld\+json/i

export function isCaptchaWall(page: FetchedResource): boolean {
  const html = page.body.toString('utf8', 0, Math.min(page.body.length, 400_000))
  if (WALL_TITLES.test(html)) return true
  const hasMarker = WALL_MARKERS.test(html) || CAPTCHA_WIDGETS.test(html)
  const isNearlyEmpty = measureVisibleText(html) < NEARLY_EMPTY_TEXT
  if (CHALLENGE_STATUSES.has(page.status)) return hasMarker || isNearlyEmpty
  // A page that answered normally: Cloudflare's bot script or a form's captcha sit on many real pages
  return hasMarker && isNearlyEmpty && !PAGE_IDENTITY.test(html)
}
