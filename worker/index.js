// The site's only server code: POST /api/contact.
//
// Everything else is static files in dist/, served by Cloudflare before this
// Worker runs (wrangler.jsonc sends only /api/* here).
//
// 1. Checks the fields; bots that fill the hidden "company" field get a quiet "sent".
// 2. If TURNSTILE_SECRET_KEY is set, verifies the Turnstile token.
// 3. Emails the message with Resend to CONTACT_TO_EMAIL, reply-to the sender.
//
// Replies with JSON when the page's script asks for it; otherwise redirects
// back to /about with ?sent=1 or ?error=1, so the form works as plain HTML.
//
// Secrets: `npx wrangler secret put RESEND_API_KEY` (and TURNSTILE_SECRET_KEY
// if you turn Turnstile on). Locally, put them in .dev.vars.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const STATUS = {sent: 200, invalid: 400, spam_check_failed: 403, send_failed: 502, not_configured: 503}

const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const field = (form, name, max = 200) => String(form.get(name) ?? '').trim().slice(0, max)

async function verifyTurnstile(secret, token, ip) {
  if (!token || token.length > 2048) return false
  const body = new FormData()
  body.append('secret', secret)
  body.append('response', token)
  if (ip) body.append('remoteip', ip)
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {method: 'POST', body})
    return (await res.json()).success === true
  } catch {
    return false
  }
}

async function contact(request, env) {
  const wantsJson = (request.headers.get('accept') ?? '').includes('application/json')
  const reply = (outcome) =>
    wantsJson
      ? Response.json({ok: outcome === 'sent', outcome}, {status: STATUS[outcome]})
      : Response.redirect(new URL(outcome === 'sent' ? '/about?sent=1#contact' : '/about?error=1#contact', request.url), 303)

  let form
  try {
    form = await request.formData()
  } catch {
    return reply('invalid')
  }
  if (field(form, 'company')) return reply('sent')

  const firstName = field(form, 'firstName', 100)
  const lastName = field(form, 'lastName', 100)
  const email = field(form, 'email', 254)
  const message = field(form, 'message', 5000)
  if (!firstName || !lastName || !EMAIL_RE.test(email)) return reply('invalid')

  const to = (env.CONTACT_TO_EMAIL ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  if (!to.length || !env.CONTACT_FROM_EMAIL || !env.RESEND_API_KEY) {
    console.error('Contact form not configured: set CONTACT_TO_EMAIL, CONTACT_FROM_EMAIL and RESEND_API_KEY')
    return reply('not_configured')
  }
  if (env.TURNSTILE_SECRET_KEY) {
    const ok = await verifyTurnstile(env.TURNSTILE_SECRET_KEY, field(form, 'cf-turnstile-response', 4096), request.headers.get('cf-connecting-ip'))
    if (!ok) return reply('spam_check_failed')
  }

  const name = `${firstName} ${lastName}`
  const lines = [`Name: ${name}`, `Email: ${email}`, ...(message ? ['', message] : [])]
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json'},
    body: JSON.stringify({
      from: `rachelschusterbauer.com <${env.CONTACT_FROM_EMAIL}>`,
      to,
      reply_to: email,
      subject: `Website message from ${name}`,
      text: lines.join('\n'),
      html: lines.map((l) => (l ? `<p>${escapeHtml(l)}</p>` : '')).join(''),
    }),
  })
  if (!res.ok) console.error(`Resend error ${res.status}: ${await res.text()}`)
  return reply(res.ok ? 'sent' : 'send_failed')
}

export default {
  async fetch(request, env) {
    const {pathname} = new URL(request.url)
    if (pathname === '/api/contact') {
      if (request.method !== 'POST') return new Response('Method not allowed', {status: 405, headers: {Allow: 'POST'}})
      return contact(request, env)
    }
    if (pathname.startsWith('/api/')) return new Response('Not found', {status: 404})
    return env.ASSETS.fetch(request)
  },
}
