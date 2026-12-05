import { h, type VNode } from 'vue'
import { sanitizeText } from '#shared/text/sanitize-text'
import { sanitizeUrl } from '#shared/text/url'

/**
 * A very limited, safe Markdown → VNodes (never raw HTML nor v-html): **bold**, *italic*, `code`, "-" lists,
 * line breaks and automatic http(s) links. The text is sanitised again; this only formats it.
 */

type InlineNode = VNode | string

const INLINE_TOKEN_PATTERN = /(\*\*[^*\n]{1,200}\*\*|\*[^*\n]{1,200}\*|`[^`\n]{1,120}`|https?:\/\/[^\s<>"'`]{3,300})/g
const TRAILING_PUNCTUATION = /[.,;:!?)]+$/
const LIST_ITEM_PATTERN = /^\s*[-*•]\s+(.*)$/
const HEADING_MARKS = /^#{1,6}\s+/

/** "example.com/…" instead of the whole address. */
function shortenLinkLabel(href: string): string {
  try {
    const url = new URL(href)
    return url.hostname.replace(/^www\./, '') + (url.pathname.length > 1 ? '/…' : '')
  }
  catch {
    return href
  }
}

function renderLink(token: string, key: string): InlineNode[] {
  const address = token.replace(TRAILING_PUNCTUATION, '')
  const href = sanitizeUrl(address)
  if (!href) return [token]
  const link = h('a', { key, href, target: '_blank', rel: 'noopener noreferrer nofollow ugc' }, shortenLinkLabel(href))
  const trailing = token.slice(address.length)
  return trailing ? [link, trailing] : [link]
}

function renderToken(token: string, key: string): InlineNode[] {
  if (token.startsWith('**')) return [h('strong', { key }, token.slice(2, -2))]
  if (token.startsWith('`')) return [h('code', { key }, token.slice(1, -1))]
  if (token.startsWith('*')) return [h('em', { key }, token.slice(1, -1))]
  return renderLink(token, key)
}

function renderInline(text: string, keyPrefix: string): InlineNode[] {
  const nodes: InlineNode[] = []
  let consumed = 0
  let tokenCount = 0
  for (const match of text.matchAll(INLINE_TOKEN_PATTERN)) {
    const start = match.index ?? 0
    if (start > consumed) nodes.push(text.slice(consumed, start))
    nodes.push(...renderToken(match[0], `${keyPrefix}-${tokenCount++}`))
    consumed = start + match[0].length
  }
  if (consumed < text.length) nodes.push(text.slice(consumed))
  return nodes
}

class BlockCollector {
  readonly blocks: VNode[] = []
  private paragraphLines: string[] = []
  private listItems: string[] = []

  addParagraphLine(line: string): void {
    this.closeList()
    this.paragraphLines.push(line.replace(HEADING_MARKS, ''))
  }

  addListItem(item: string): void {
    this.closeParagraph()
    this.listItems.push(item)
  }

  closeParagraph(): void {
    if (!this.paragraphLines.length) return
    const key = `p${this.blocks.length}`
    const children = this.paragraphLines.flatMap((line, index) => [...(index ? [h('br')] : []), ...renderInline(line, `${key}-${index}`)])
    this.blocks.push(h('p', { key }, children))
    this.paragraphLines = []
  }

  closeList(): void {
    if (!this.listItems.length) return
    const key = `ul${this.blocks.length}`
    this.blocks.push(h('ul', { key }, this.listItems.map((item, index) => h('li', { key: `${key}-${index}` }, renderInline(item, `${key}-${index}`)))))
    this.listItems = []
  }
}

export function renderSafeMarkdown(source: string | null | undefined): VNode[] {
  const text = sanitizeText(source ?? '', { multiline: true })
  const collector = new BlockCollector()
  for (const rawLine of text ? text.split('\n') : []) {
    const line = rawLine.trimEnd()
    const listItem = LIST_ITEM_PATTERN.exec(line)
    if (listItem) collector.addListItem(listItem[1]!)
    else if (line.trim()) collector.addParagraphLine(line)
    else {
      collector.closeParagraph()
      collector.closeList()
    }
  }
  collector.closeParagraph()
  collector.closeList()
  return collector.blocks
}
