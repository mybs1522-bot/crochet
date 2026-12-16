// Called by the thank-you page: confirms the payment server-side, then shows course access.
// Also sends the access email if the webhook has not done it yet.
import { paidOrder, deliverOnce, access, json } from './_lib/shop.js';

const mask = e => e.replace(/^(.)(.*)(@.*)$/, (m, a, b, c) => a + '•'.repeat(Math.min(b.length, 6)) + c);

export async function GET(request) {
  const pi = await paidOrder(new URL(request.url).searchParams.get('payment_intent'));
  if (!pi) return json({ ok: false }, 404);
  let emailed = Boolean(pi.metadata.access_emailed);
  try { if (await deliverOnce(pi)) emailed = true; } catch (e) { console.error('verify email', e.message); }
  return json({ ok: true, name: pi.metadata.name, email: mask(pi.metadata.email), emailed, ...access() });
}
