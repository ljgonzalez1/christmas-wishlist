/**
 * Brand colours of the e-mails: always the LIGHT theme (cream page, white card, dark text). There is no dark
 * variant, and the message declares itself light-only so the clients that honour it (Apple Mail, iOS, Outlook for
 * Mac, Thunderbird…) do not recolour it; the web copy (/mail/…) looks the same.
 */
export const MAIL_BUTTON_COLORS = { primary: '#c3163a', success: '#157a47', danger: '#8f0e25', neutral: '#41524a' } as const

export const MAIL_FONT_STACK = '-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif'

export const MAIL_STYLESHEET = `
  :root{color-scheme:light only;supported-color-schemes:light only}
  body{margin:0;padding:0;width:100%!important;background:#f3efe6;-webkit-text-size-adjust:100%}
  img{border:0;outline:none;text-decoration:none;-ms-interpolation-mode:bicubic;display:block;height:auto}
  .hero-img{width:100%;max-width:600px;border-radius:22px 22px 0 0}
  .icon-img{width:88px;height:88px;margin:0 auto;border-radius:24px;box-shadow:0 8px 24px rgba(195,22,58,.25)}
  .divider-img{width:100%;max-width:520px;margin:6px auto 18px}
  .footer-img{width:44px;height:44px;margin:0 auto 8px;border-radius:12px}
  .card{background:#fffdf8;border-radius:22px;box-shadow:0 12px 40px rgba(15,30,25,.12)}
  .code{font-family:'SFMono-Regular',Menlo,Consolas,'Courier New',monospace;letter-spacing:6px}
  .tech{font-family:'SFMono-Regular',Menlo,Consolas,'Courier New',monospace;font-size:12px;white-space:pre-wrap;word-break:break-all}
  a.btn:hover{filter:brightness(1.08)}
  @media (max-width:620px){
    .wrap{width:100%!important}
    .pad{padding:22px 18px!important}
    .btn-cell{display:block!important;width:100%!important;text-align:center!important}
    a.btn{display:block!important}
    h1{font-size:24px!important}
    .code{font-size:26px!important;letter-spacing:4px}
  }
`
