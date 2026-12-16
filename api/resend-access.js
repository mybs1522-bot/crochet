// "Resend my access email" button. It only ever sends to the email on the paid order,
// at most 5 times and once a minute, so it can't be used to spam anyone.
import { stripe, paidOrder, sendAccessEmail, json } from './_lib/shop.js';

export async function POST(request) {
  let body;
  try { body = await request.json(); } catch { return json({ error: 'Bad request' }, 400); }
  const pi = await paidOrder(body.payment_intent);
  if (!pi) return json({ error: 'Order not found.' }, 404);
  const count = parseInt(pi.metadata.resend_count || '0', 10);
  const last = parseInt(pi.metadata.resend_at || '0', 10);
  const now = Math.floor(Date.now() / 1000);
  if (count >= 5) return json({ error: 'Email limit reached. Please contact support.' }, 429);
  if (now - last < 60) return json({ error: 'Please wait a minute before trying again.' }, 429);
  try {
    await sendAccessEmail(pi);
    await stripe.paymentIntents.update(pi.id, { metadata: { resend_count: String(count + 1), resend_at: String(now), access_emailed: pi.metadata.access_emailed || String(now) } });
    return json({ ok: true });
  } catch (e) {
    console.error('resend-access', e.message);
    return json({ error: 'Could not send the email right now. Please try again shortly.' }, 502);
  }
}
