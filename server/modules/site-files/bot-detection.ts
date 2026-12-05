/**
 * While the site is private (SITE_INDEXABLE=false) search engines and AI crawlers get an almost empty page (403 on
 * /api and /media); social preview bots (WhatsApp, Telegram…) only get generic Open Graph tags.
 */
export type BotKind = 'social' | 'blocked'

const SOCIAL_PREVIEW_PATTERN = /facebookexternalhit|facebot|twitterbot|whatsapp|telegrambot|slackbot|slack-imgproxy|discordbot|linkedinbot|skypeuripreview|iframely|embedly|mastodon|signal|vkshare|viber|line\/|kakaotalk/i
const CRAWLER_NAMES = [
  'gptbot', 'chatgpt-user', 'oai-searchbot', 'claudebot', 'claude-web', 'claude-user', 'claude-searchbot', 'anthropic-ai',
  'ccbot', 'perplexitybot', 'perplexity-user', 'googleother', 'google-cloudvertexbot', 'google-extended', 'bytespider',
  'amazonbot', 'applebot', 'meta-externalagent', 'meta-externalfetcher', 'facebookbot', 'diffbot', 'cohere-ai', 'cohere-training',
  'youbot', 'ai2bot', 'omgili', 'imagesiftbot', 'timpibot', 'kangaroo bot', 'pangubot', 'webzio', 'duckassistbot', 'mistralai',
  'petalbot', 'brightbot', 'img2dataset', 'icc-crawler', 'sidetrade', 'velenpublicwebcrawler', 'iaskspider', 'novellum',
  'tiktokspider', 'firecrawl', 'crawlspace', 'scrapy', 'phindbot', 'kagibot', 'andibot', 'bravebot', 'deepseek', 'qwen',
  'googlebot', 'adsbot-google', 'mediapartners-google', 'bingbot', 'bingpreview', 'msnbot', 'slurp', 'duckduckbot',
  'baiduspider', 'yandex', 'sogou', 'exabot', 'seznambot', 'qwantify', 'mojeekbot', 'semrushbot', 'ahrefsbot', 'mj12bot',
  'dotbot', 'dataforseobot', 'blexbot', 'barkrowler', 'serpstatbot', 'rogerbot', 'screaming frog', 'pinterestbot',
  'archive.org_bot', 'ia_archiver', 'heritrix', 'commoncrawl',
]
const CRAWLER_PATTERN = new RegExp(CRAWLER_NAMES.map(name => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'i')

export const ROBOTS_HEADER = 'noindex, nofollow, noarchive, nosnippet, noimageindex, notranslate, noai, noimageai'
/** 16.11.1: an indexable site whose AI switch is off */
export const NO_AI_HEADER = 'noai, noimageai'

/**
 * 16.11.1: the crawlers that read for AI systems (training, answers), named as robots.txt knows them. With the site
 * indexable but its AI switch off, robots.txt turns them away and, with "block bots", they get the empty page.
 */
export const AI_CRAWLER_AGENTS = [
  'GPTBot', 'ChatGPT-User', 'OAI-SearchBot', 'ClaudeBot', 'Claude-User', 'Claude-SearchBot', 'anthropic-ai', 'CCBot',
  'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'GoogleOther', 'Google-CloudVertexBot', 'Applebot-Extended', 'Bytespider',
  'Amazonbot', 'meta-externalagent', 'meta-externalfetcher', 'FacebookBot', 'Diffbot', 'cohere-ai', 'cohere-training-data-crawler',
  'YouBot', 'AI2Bot', 'Omgili', 'ImagesiftBot', 'Timpibot', 'PanguBot', 'Webzio-Extended', 'DuckAssistBot', 'MistralAI-User',
  'img2dataset', 'Kangaroo Bot', 'TikTokSpider', 'FirecrawlAgent', 'PhindBot', 'DeepSeekBot',
]
const AI_CRAWLER_PATTERN = new RegExp(AI_CRAWLER_AGENTS.map(name => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'i')

export function isAiCrawler(userAgent: string | undefined): boolean {
  return !!userAgent && AI_CRAWLER_PATTERN.test(userAgent)
}

export function classifyBot(userAgent: string | undefined): BotKind | null {
  if (!userAgent) return null
  if (CRAWLER_PATTERN.test(userAgent)) return 'blocked'
  return SOCIAL_PREVIEW_PATTERN.test(userAgent) ? 'social' : null
}
