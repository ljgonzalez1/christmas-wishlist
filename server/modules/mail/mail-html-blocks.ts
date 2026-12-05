import { buildAssetUrl } from '../storage/file-addresses'
import type { MailButton, MailContent, MailProblemBlock } from './mail-content'
import { escapeHtml } from './mail-escaping'
import { MAIL_BUTTON_COLORS } from './mail-styles'

/** HTML fragments of the e-mail body. Every dynamic value goes through escapeHtml. */
/** A picture of the assets bucket, written out in full (an e-mail has no page to be relative to). */
export function buildSiteAssetUrl(assetName: string): string {
  return buildAssetUrl(assetName, 'absolute')
}

export function renderParagraph(text: string): string {
  return `<p class="txt" style="margin:0 0 14px;font-size:16px;line-height:1.6;color:#1d2b24">${escapeHtml(text)}</p>`
}

function renderButton(button: MailButton): string {
  const color = MAIL_BUTTON_COLORS[button.tone ?? 'primary']
  return `<td class="btn-cell" style="padding:6px"><a href="${escapeHtml(button.url)}" class="btn" style="display:inline-block;background:${color};color:#ffffff;text-decoration:none;font-weight:700;font-size:16px;line-height:20px;padding:13px 24px;border-radius:999px;mso-padding-alt:0;">${escapeHtml(button.label)}</a></td>`
}

export function renderCode(content: MailContent): string {
  if (!content.code) return ''
  return `<p class="muted" style="margin:18px 0 6px;text-align:center;font-size:13px;text-transform:uppercase;letter-spacing:2px;color:#5f665d">${escapeHtml(content.code.label)}</p>
  <p style="margin:0 0 18px;text-align:center"><span class="code code-box" style="display:inline-block;font-size:32px;font-weight:700;background:#f8f1df;color:#7a4b00;border:2px dashed #d4a017;border-radius:14px;padding:12px 20px">${escapeHtml(content.code.value)}</span></p>`
}

export function renderDetails(content: MailContent): string {
  if (!content.details?.length) return ''
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="detail-box" style="margin:6px 0 16px;background:#f8f3e9;border-radius:14px"><tr><td style="padding:14px 18px;font-size:14px;line-height:1.7;color:#41524a" class="txt">${content.details.map(escapeHtml).join('<br>')}</td></tr></table>`
}

function renderProblem(problem: MailProblemBlock): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px;background:#fff1f2;border-left:6px solid #c3163a;border-radius:12px"><tr><td style="padding:14px 18px">
  <p style="margin:0 0 8px;font-size:22px;line-height:1.25;font-weight:800;color:#b0102e">&#9679; ${escapeHtml(problem.title)}</p>
  <p class="txt" style="margin:0 0 8px;font-size:16px;line-height:1.55;color:#1d2b24">${escapeHtml(problem.explanation)}</p>
  <p class="txt" style="margin:0 0 8px;font-size:15px;line-height:1.5;font-weight:700;color:#1d2b24">${escapeHtml(problem.action)}</p>
  <p class="muted" style="margin:0 0 8px;font-size:13px;line-height:1.5;color:#5f665d">${escapeHtml(problem.occurrences)}</p>
  <pre class="tech" style="margin:0;white-space:pre-wrap;word-break:break-word;font-size:12px;line-height:1.45;color:#41524a;background:#f8f3e9;border-radius:10px;padding:10px 12px">${escapeHtml(problem.technical)}</pre>
</td></tr></table>`
}

export function renderProblems(content: MailContent): string {
  return (content.problems ?? []).map(renderProblem).join('')
}

export function renderButtons(content: MailContent): string {
  if (!content.buttons?.length) return ''
  const lead = content.buttonsLead
    ? `<tr><td class="pad" align="center" style="padding:4px 38px 2px"><p class="muted" style="margin:0;font-size:15px;line-height:1.5;color:#5f665d">${escapeHtml(content.buttonsLead)}</p></td></tr>`
    : ''
  return `${lead}<tr><td align="center" style="padding:4px 30px 10px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>${content.buttons.map(renderButton).join('')}</tr></table></td></tr>`
}

export function renderFallbackLink(content: MailContent, fallbackLabel: string): string {
  if (!content.fallbackUrl) return ''
  return `<tr><td class="pad" style="padding:8px 38px 0"><p class="muted" style="margin:0;font-size:12px;line-height:1.5;color:#6b6457">${escapeHtml(fallbackLabel)}<br><a href="${escapeHtml(content.fallbackUrl)}" class="lnk" style="color:#c3163a;word-break:break-all">${escapeHtml(content.fallbackUrl)}</a></p></td></tr>`
}

export function renderNotes(content: MailContent, secretNote: string): string {
  if (!content.notes?.length && !content.secret) return ''
  const notes = (content.notes ?? []).map(note => `<p class="muted" style="margin:0 0 10px;font-size:14px;line-height:1.55;color:#5f665d">${escapeHtml(note)}</p>`).join('')
  const secret = content.secret
    ? `<p style="margin:0 0 10px;font-size:14px;line-height:1.55;color:#7a4b00;background:#fff4cc;border-radius:12px;padding:10px 14px">${escapeHtml(secretNote)}</p>`
    : ''
  return `<tr><td class="pad" style="padding:18px 38px 6px">${notes}${secret}</td></tr>`
}
