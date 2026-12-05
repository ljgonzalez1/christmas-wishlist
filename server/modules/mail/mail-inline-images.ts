import { findCanonicalOrigin } from '#server/core/config/site-links'
import { readSiteAsset } from '../site-assets/site-asset-service'

/**
 * At delivery the site's e-mail pictures travel INSIDE the message (Content-ID attachments): they show even when the
 * client blocks remote images or the site cannot be reached. The web copy keeps the links to /site/. Over SMTP each
 * Content-ID is a full message id ("mail-header.jpg@mail.example.com", RFC 2392): forwarders such as addy.io parse
 * and rebuild the message, and a bare name is not a valid id.
 */
export interface InlineImage {
  filename: string
  /** The HTML refers to it as cid:<contentId> */
  contentId: string
  content: Buffer
  contentType: string
}

export interface EmbeddedHtml {
  html: string
  images: InlineImage[]
}

const SITE_IMAGE_PATTERN = /src="([^"]+\/site\/(mail-[a-z0-9-]+\.(?:png|jpg)))"/g

async function loadImages(names: string[], cidDomain: string | null): Promise<InlineImage[]> {
  const loaded = await Promise.all(names.map(async (filename) => {
    const asset = await readSiteAsset(filename)
    return asset ? { filename, contentId: cidDomain ? `${filename}@${cidDomain}` : filename, content: asset.data, contentType: asset.contentType } : null
  }))
  return loaded.filter((image): image is InlineImage => image !== null)
}

/** cidDomain: the sender's domain over SMTP; null for the SMTP2GO API, which names each inline part by its file name. */
export async function attachSiteImages(html: string, cidDomain: string | null): Promise<EmbeddedHtml> {
  const origin = findCanonicalOrigin()
  const names = [...new Set([...html.matchAll(SITE_IMAGE_PATTERN)].filter(match => match[1]!.startsWith(origin)).map(match => match[2]!))]
  const images = await loadImages(names, cidDomain)
  const contentIds = new Map(images.map(image => [image.filename, image.contentId]))
  const rewritten = html.replace(SITE_IMAGE_PATTERN, (whole, url: string, filename: string) => {
    const contentId = url.startsWith(origin) ? contentIds.get(filename) : undefined
    return contentId ? `src="cid:${contentId}"` : whole
  })
  return { html: rewritten, images }
}
