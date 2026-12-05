import { APP_VERSION } from '#shared/constants/app'
import { PAGE_PATHS } from '#shared/constants/routes'
import { listPageHostClaims } from '#shared/network/path-claims'
import { getNetworkSettings } from '../infrastructure/network-settings-service'
import { getStorageBuckets } from '../storage/storage-config'
import { AI_CRAWLER_AGENTS } from './bot-detection'
import { getSiteOrigin, isAiAllowed, isSiteIndexable, listSiteTexts, PUBLIC_PAGES } from './public-pages'

/**
 * robots.txt, ai.txt, llms.txt, llms-full.txt and humans.txt. The API's and the buckets' paths on the page hosts
 * come from the network settings (never fixed): the system's files may be read, the API and the other buckets not.
 */
const PRIVATE_PAGE_PATHS = ['/setup', '/logs/', '/r/', PAGE_PATHS.admin, PAGE_PATHS.myList, PAGE_PATHS.reservations, '/split/', '/members/']

function listNetworkPaths(): { assets: string[], hidden: string[] } {
  const claims = listPageHostClaims(getNetworkSettings(), getStorageBuckets())
  const addSlash = (path: string): string => `${path}/`
  return {
    assets: [...new Set(claims.filter(claim => claim.owner === 'assets').map(claim => addSlash(claim.path)))],
    hidden: [...new Set(claims.filter(claim => claim.owner !== 'assets').map(claim => addSlash(claim.path)))],
  }
}

function listPrivatePaths(): string[] {
  return [...listNetworkPaths().hidden, ...PRIVATE_PAGE_PATHS]
}
const SOCIAL_PREVIEW_BOTS = ['facebookexternalhit', 'Twitterbot', 'WhatsApp', 'TelegramBot', 'Slackbot', 'Discordbot', 'LinkedInBot']

function getMainSiteName(): string {
  return listSiteTexts()[0]?.name ?? ''
}

export function buildRobotsTxt(): string {
  const name = getMainSiteName()
  if (!isSiteIndexable()) {
    return [
      `# ${name} — private family site. Do not index, do not train.`, '',
      ...SOCIAL_PREVIEW_BOTS.map(bot => `User-agent: ${bot}`), 'Allow: /$',
      ...listNetworkPaths().assets.flatMap(path => [`Allow: ${path}og-es.jpg`, `Allow: ${path}og-en.jpg`]), 'Disallow: /', '',
      'User-agent: *', 'Disallow: /', '',
    ].join('\n')
  }
  // 16.11.1: AI crawlers on their own switch
  const aiGroups = isAiAllowed() ? [] : [...AI_CRAWLER_AGENTS.map(agent => `User-agent: ${agent}`), 'Disallow: /', '']
  return [
    `# ${name}`, '', ...aiGroups, 'User-agent: *', 'Allow: /$',
    ...PUBLIC_PAGES.filter(page => page.path !== '/').map(page => `Allow: ${page.path}$`),
    ...listNetworkPaths().assets.map(path => `Allow: ${path}`), 'Allow: /llms.txt', 'Allow: /llms-full.txt',
    ...listPrivatePaths().map(path => `Disallow: ${path}`), '',
    `Sitemap: ${getSiteOrigin()}/sitemap.xml`, '',
  ].join('\n')
}

export function buildAiTxt(): string {
  const name = getMainSiteName()
  if (!isSiteIndexable()) return `# ${name} — private site\nUser-Agent: *\nDisallow: /\nDisallow: *\n`
  if (!isAiAllowed()) return `# ${name} — not for AI systems\nUser-Agent: *\nDisallow: /\nDisallow: *\n`
  const { assets, hidden } = listNetworkPaths()
  const lines = ['User-Agent: *', 'Allow: /', ...[...hidden, '/setup', '/logs/', '/r/'].map(path => `Disallow: ${path}`), ...assets.map(path => `Allow: ${path}`)]
  return `# ${name}\n# Public pages may be used by AI systems. Private lists, photos and the API are never public.\n${lines.join('\n')}\n`
}

function buildPrivateNotice(): string {
  return `# ${getMainSiteName()}\n\n> Private site. No content is available.\n`
}

function listOtherNames(): string {
  return listSiteTexts().slice(1).map(text => `${text.name}: ${text.description}`).join('\n')
}

export function buildLlmsTxt(): string {
  if (!isAiAllowed()) return buildPrivateNotice()
  const [main] = listSiteTexts()
  const origin = getSiteOrigin()
  return `# ${main?.name ?? ''}

> ${main?.description ?? ''}

${listOtherNames()}

A private, self-hosted Christmas wish list for a family: every member publishes the gifts they would like, the
others reserve them (alone or splitting the price by percentage) without the recipient ever knowing who gives
what, and everyone keeps track of their own budget. Lists, photos and personal data are only visible to signed-in
members of the family.

## Public pages

- [Home](${origin}/): what the site is and the countdown to Christmas
- [Sign in](${origin}${PAGE_PATHS.signIn})
- [Request an account](${origin}${PAGE_PATHS.createAccount})
- [About](${origin}${PAGE_PATHS.about}): features, privacy and technology

## Optional

- [Full description](${origin}/llms-full.txt)
- [Humans](${origin}/humans.txt)
`
}

export function buildLlmsFullTxt(): string {
  if (!isAiAllowed()) return buildPrivateNotice()
  const [main] = listSiteTexts()
  const origin = getSiteOrigin()
  return `# ${main?.name ?? ''}

> ${main?.description ?? ''}

${listOtherNames()}

## What it is

A private web application (installable as a PWA on Android, iOS/iPadOS, Windows, macOS and Linux) where a family
organises Christmas gifts:

- Each member keeps a wish list: name, price, store, link, variant/size, priority, category and photos.
- Other members see that list and reserve a gift. The owner never sees who reserved it, unless the person who
  gives it explicitly chooses to reveal it (off by default, with a confirmation); the administrator can disable
  revealing altogether.
- A reserved gift can be split among several people by percentage; the total never exceeds 100 %. Invitations
  expire after 1–12 days, never after 26 December.
- Everyone has a personal budget and a simple ledger with charts.
- A landing page with a flip-clock countdown to midnight of 25 December in the site's time zone.
- Accessibility: alternative text, ARIA labels, keyboard navigation, adjustable text size, high contrast,
  reading font and spacing, and per-device animation settings.
- Spanish (Chile, Argentina, Spain, Mexico), English (United Kingdom, United States) and French (France, Canada).

## Privacy

Lists, photos, names and any personal data are only shown to signed-in members. Photo links are signed and
expire with the session. Search engines may index only the public pages.

## Technology

Nuxt 4 (server-side rendering with SPA navigation), Vue 3, TypeScript, Tailwind CSS v4, PostgreSQL and Docker
Compose. MIT licensed. Author: Luis González.

## Public pages

- [Home](${origin}/)
- [Sign in](${origin}${PAGE_PATHS.signIn})
- [Request an account](${origin}${PAGE_PATHS.createAccount})
- [About](${origin}${PAGE_PATHS.about})
- [Summary for language models](${origin}/llms.txt)
`
}

export function buildHumansTxt(): string {
  return `/* TEAM */
Author: Luis González

/* THANKS */
Testers: the people who keep asking for socks every year.
Fonts: Mountains of Christmas (SIL Open Font License 1.1).

/* SITE */
Version: ${APP_VERSION}
License: MIT
Language: Spanish (Chile, Argentina, Spain, Mexico) / English (United Kingdom, United States) / French (France, Canada)
Doctype: HTML5
Standards: HTML5, CSS3 (Tailwind CSS v4), ECMAScript 2023, WAI-ARIA 1.2, WCAG 2.2 AA, Web App Manifest, Service Workers, Lottie
Components: Nuxt 4, Vue 3, Nitro, TypeScript (strict), Tailwind CSS v4, Zod, Sharp, postgres.js, jose, bcryptjs, nodemailer
Infrastructure: NGINX, Node.js 22, PostgreSQL, Garage S3, Docker Compose
`
}
