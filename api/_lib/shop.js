// Shared helpers for the checkout functions. Every secret comes from environment variables
// set on the host (Vercel → Project → Settings → Environment Variables). Never put keys in files.
import { createHash } from 'node:crypto';
import Stripe from 'stripe';

const env = (k, d) => process.env[k] || d;
export const stripe = new Stripe(env('STRIPE_SECRET_KEY', ''));

// The price is decided here on the server, never by the browser.
export const PRODUCT = 'crochet-course';
export const CURRENCY = env('CURRENCY', 'usd');
const SALE = parseInt(env('PRICE_CENTS', '4900'), 10);        // 4900 = $49.00
const REGULAR = parseInt(env('REGULAR_CENTS', '9900'), 10);   // 9900 = $99.00
// Optional real launch deadline (ISO date, e.g. 2027-01-15T23:59:00+05:30).
// Before it: sale price, and the page shows the cut price + countdown. After it: the regular price is charged.
// Not set: always the sale price, with no cut price or countdown shown.
export function pricing(now = Date.now()) {
  const end = Date.parse(env('LAUNCH_ENDS', ''));
  if (!end) return { amount: SALE, regularAmount: null, launchEnds: null };
  return now < end ? { amount: SALE, regularAmount: REGULAR, launchEnds: new Date(end).toISOString() }
                   : { amount: REGULAR, regularAmount: null, launchEnds: null };
}

export const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export const validEmail = e => typeof e === 'string' && e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Loads a PaymentIntent and checks it is a paid order for this course.
export async function paidOrder(piId) {
  if (typeof piId !== 'string' || !/^pi_[A-Za-z0-9]+$/.test(piId)) return null;
  const pi = await stripe.paymentIntents.retrieve(piId).catch(() => null);
  if (!pi || pi.status !== 'succeeded' || pi.metadata?.product !== PRODUCT) return null;
  return pi;
}

const DEFAULT_DELIVERY_URL = 'https://drive.google.com/drive/folders/1nPBjE2lF69x2nd7lGw9O8EhKV7bhMch6?usp=sharing';

export const access = () => {
  const courseUrl = env('COURSE_URL', DEFAULT_DELIVERY_URL);
  const rawEbooks = env('EBOOKS_URL', '');
  const ebooksUrl = rawEbooks && rawEbooks !== courseUrl ? rawEbooks : '';
  return { courseUrl, ebooksUrl };
};

// Sends the course-access email through Resend (resend.com).
export async function sendAccessEmail(pi) {
  const to = pi.metadata.email, name = pi.metadata.name || 'friend';
  const { courseUrl, ebooksUrl } = access();
  const site = env('SITE_URL', '');
  const support = env('SUPPORT_EMAIL', '');
  const btn = (href, label) => `<a href="${esc(href)}" style="display:inline-block;background:#c4546c;color:#fff;font-weight:800;text-decoration:none;padding:14px 26px;border-radius:999px;margin:6px 0">${esc(label)}</a>`;
  const buttons = ebooksUrl
    ? `${btn(courseUrl, 'Open the course')}<br>${btn(ebooksUrl, 'Get the 1,000+ ebooks')}`
    : btn(courseUrl, 'Open your course & 1,000+ ebooks');
  const html = `<div style="font-family:Nunito,Arial,sans-serif;max-width:520px;margin:0 auto;color:#3b2228;line-height:1.6">
  <h1 style="font-size:26px;margin:0 0 6px">Welcome, ${esc(name)}!</h1>
  <p>Thank you for joining <b>Learn Crochet with Sana</b>. Your course and your 1,000+ pattern ebooks are ready.</p>
  <p>${buttons}</p>
  <p style="font-size:14px;color:#6e4f56;word-break:break-all">Direct access link: <a href="${esc(courseUrl)}">${esc(courseUrl)}</a></p>
  <p>Start with Day 1: just your hook, some yarn and 20 quiet minutes.</p>
  ${site ? `<p>Lost this email later? Your access page: <a href="${esc(site)}/thank-you.html?payment_intent=${esc(pi.id)}">open it here</a>.</p>` : ''}
  ${support ? `<p>Questions? Just reply or write to <a href="mailto:${esc(support)}">${esc(support)}</a>.</p>` : ''}
  <p style="font-family:Caveat,cursive;font-size:24px;color:#c4546c">Happy hooking, Sana</p></div>`;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${env('RESEND_API_KEY', '')}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: env('MAIL_FROM', 'Learn Crochet with Sana <orders@learncrochet.org>'),
      to: [to], subject: 'Your crochet course is ready 🧶', html,
      ...(support ? { reply_to: support } : {})
    })
  });
  if (!r.ok) throw new Error('Resend ' + r.status + ' ' + (await r.text()).slice(0, 200));
}

// Emails access once per order. Stripe metadata records that it was sent, so the
// webhook and the thank-you page never both send it.
const sha256 = s => createHash('sha256').update(String(s).trim().toLowerCase()).digest('hex');

export async function sendMetaPurchase(pi) {
  const pixelId = env('META_PIXEL_ID', '2180935369175170');
  const token = env('META_CAPI_TOKEN', '');
  if (!pixelId || !token) return false;
  const site = env('SITE_URL', '');
  const email = pi.metadata?.email || pi.receipt_email || '';
  const user_data = email ? { em: [sha256(email)] } : {};
  const value = Number(((pi.amount_received || pi.amount || 0) / 100).toFixed(2));
  const currency = String(pi.currency || CURRENCY || 'usd').toUpperCase();
  const payload = {
    data: [{
      event_name: 'Purchase',
      event_time: Math.floor(Date.now() / 1000),
      event_id: pi.id,
      action_source: 'website',
      ...(site ? { event_source_url: `${site.replace(/\/$/, '')}/thank-you.html` } : {}),
      user_data,
      custom_data: { value, currency }
    }]
  };
  const r = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(pixelId)}/events?access_token=${encodeURIComponent(token)}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!r.ok) throw new Error('Meta CAPI ' + r.status + ' ' + (await r.text()).slice(0, 200));
  return true;
}

export async function deliverOnce(pi) {
  if (pi.metadata.access_emailed) return false;
  await sendAccessEmail(pi);
  try { await sendMetaPurchase(pi); } catch (e) { console.error('meta capi', e.message); }
  await stripe.paymentIntents.update(pi.id, { metadata: { access_emailed: String(Math.floor(Date.now() / 1000)) } });
  return true;
}
