import { PAGE_PATHS } from '#shared/constants/routes'
import { formatDateTimeLong } from '#shared/i18n/date-format'
import { getLanguage } from '#shared/i18n/locale-profiles'
import type { LocaleCode } from '#shared/i18n/locale-codes'
import type { MessageKey, MessageParams } from '#shared/i18n/message-types'
import { createTranslator } from '#shared/i18n/translate'
import { getSiteText } from '#server/core/config/site-links'
import { escapeMarkup, type PlainPage } from '#server/core/http/plain-page'
import type { Account } from '../accounts/account-types'

/** The pages of the e-mailed review links (approve / reject a sign-up request). */
const REVIEW_STYLESHEET = `
:root{color-scheme:light dark;--bg:#f6f3ee;--card:#fff;--ink:#1d2433;--muted:#5b6475;--line:#e3ddd2;--good:#1f7a4d;--bad:#b3261e}
@media (prefers-color-scheme:dark){:root{--bg:#0b1424;--card:#121e33;--ink:#eef2f8;--muted:#a7b2c5;--line:#24324d;--good:#3fb37a;--bad:#ef6b62}}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:16px;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}
main{width:100%;max-width:440px;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:22px 20px}
.brand{margin:0 0 4px;color:var(--muted);font-size:13px}h1{margin:0 0 14px;font-size:20px;line-height:1.25}
.question{font-weight:600;margin:0 0 12px}table{width:100%;border-collapse:collapse;margin:0 0 16px;font-size:14px}
th{text-align:left;color:var(--muted);font-weight:500;padding:6px 10px 6px 0;white-space:nowrap;vertical-align:top}td{padding:6px 0;word-break:break-word}
tr+tr th,tr+tr td{border-top:1px solid var(--line)}label{display:block;font-size:14px;margin:0 0 6px;color:var(--muted)}
textarea{width:100%;font:inherit;padding:8px 10px;border-radius:10px;border:1px solid var(--line);background:transparent;color:inherit;margin:0 0 12px;resize:vertical}
button{width:100%;min-height:46px;border:0;border-radius:12px;font:600 16px/1 inherit;font-family:inherit;color:#fff;cursor:pointer}
.good{background:var(--good)}.bad{background:var(--bad)}button:focus-visible{outline:3px solid var(--ink);outline-offset:2px}
.hint{color:var(--muted);font-size:13px;margin:14px 0 0}.ok{font-size:17px;font-weight:600}a{color:inherit}
.step{margin:0 0 12px;padding:10px 12px;border-radius:10px;background:color-mix(in srgb,var(--good) 14%,transparent);font-weight:600}
.big{font-size:44px;line-height:1;margin:0 0 6px;color:var(--good)}`

export type ReviewDecisionKind = 'approve' | 'reject'

function buildPage(locale: LocaleCode, status: number, titleKey: MessageKey, body: string, allowsForms = false): PlainPage {
  const translate = createTranslator(locale)
  const siteName = getSiteText(getLanguage(locale)).name
  const title = translate(titleKey)
  return {
    status, language: getLanguage(locale), title: `${title} · ${siteName}`, stylesheet: REVIEW_STYLESHEET, allowsForms,
    body: `<p class="brand">${escapeMarkup(siteName)}</p><h1>${escapeMarkup(title)}</h1>${body}`,
  }
}

function renderPanelLink(locale: LocaleCode): string {
  const label = createTranslator(locale)('admin.review.openPanel')
  return `<p class="hint"><a href="${PAGE_PATHS.adminUsers}?status=pending">${escapeMarkup(label)}</a></p>`
}

function renderParagraph(locale: LocaleCode, key: MessageKey, params?: MessageParams): string {
  return `<p>${escapeMarkup(createTranslator(locale)(key, params))}</p>`
}

export function buildMessagePage(locale: LocaleCode, status: number, titleKey: MessageKey, key: MessageKey, params?: MessageParams): PlainPage {
  return buildPage(locale, status, titleKey, `${renderParagraph(locale, key, params)}${renderPanelLink(locale)}`)
}

export function buildNotPendingPage(locale: LocaleCode, account: Account): PlainPage {
  const translate = createTranslator(locale)
  const state = translate(account.status === 'active' ? 'userStatus.active' : 'userStatus.blocked')
  const text = `${translate('admin.review.notPending')} ${translate('admin.review.stateNow', { status: state })}`
  return buildPage(locale, 409, 'admin.review.doneTitle', `<p>${escapeMarkup(text)}</p>${renderPanelLink(locale)}`)
}

export function buildDonePage(locale: LocaleCode, decision: ReviewDecisionKind, applicantName: string): PlainPage {
  const translate = createTranslator(locale)
  const isApproval = decision === 'approve'
  return buildPage(locale, 200, isApproval ? 'admin.review.approvedTitle' : 'admin.review.rejectedTitle', `
    <p class="big">${isApproval ? '✔' : '✖'}</p>
    <p class="ok">${escapeMarkup(translate(isApproval ? 'admin.review.approvedWho' : 'admin.review.rejectedWho', { name: applicantName }))}</p>
    <p>${escapeMarkup(translate(isApproval ? 'admin.review.approved' : 'admin.review.rejected'))}</p>
    <p><strong>${escapeMarkup(translate('admin.review.closeTab'))}</strong></p>`)
}

/** Opening the link alone changes nothing: one confirm button (link scanners never press it). */
export function buildConfirmationPage(locale: LocaleCode, decision: ReviewDecisionKind, applicant: Account, token: string, timeZone: string): PlainPage {
  const translate = createTranslator(locale)
  const isApproval = decision === 'approve'
  const name = applicant.name || applicant.username
  const rows = [
    [translate('admin.review.name'), applicant.name ?? '—'],
    [translate('admin.review.username'), applicant.username],
    [translate('admin.review.email'), applicant.email ?? '—'],
    [translate('admin.review.requested'), formatDateTimeLong(applicant.createdAt, locale, timeZone)],
  ].map(([label, value]) => `<tr><th>${escapeMarkup(label!)}</th><td>${escapeMarkup(value!)}</td></tr>`).join('')
  const reasonField = isApproval
    ? ''
    : `<label for="reason">${escapeMarkup(translate('admin.users.reason'))}</label><textarea id="reason" name="reason" maxlength="500" rows="3"></textarea>`
  return buildPage(locale, 200, isApproval ? 'admin.review.oneStepApprove' : 'admin.review.oneStepReject', `
    <p class="step">${escapeMarkup(translate('admin.review.oneStepLead'))}</p>
    <p class="question">${escapeMarkup(translate(isApproval ? 'admin.review.approveQuestion' : 'admin.review.rejectQuestion', { name }))}</p>
    <table>${rows}</table>
    <form method="post" action="/r/${escapeMarkup(token)}">
      ${reasonField}
      <button type="submit" class="${isApproval ? 'good' : 'bad'}" autofocus>${escapeMarkup(translate(isApproval ? 'admin.review.approve' : 'admin.review.reject'))}</button>
    </form>
    <p class="hint">${escapeMarkup(translate('admin.review.confirmHint'))}</p>`, true)
}
