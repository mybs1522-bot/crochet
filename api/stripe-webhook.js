// Stripe webhook: emails course access as soon as a payment succeeds, even if the
// buyer closes the tab before the thank-you page loads.
// Stripe Dashboard → Developers → Webhooks → endpoint https://YOUR-SITE/api/stripe-webhook, event payment_intent.succeeded.
import { stripe, PRODUCT, deliverOnce } from './_lib/shop.js';

export async function POST(request) {
  const raw = await request.text();
  let event;
  try {
    event = await stripe.webhooks.constructEventAsync(raw, request.headers.get('stripe-signature'), process.env.STRIPE_WEBHOOK_SECRET || '');
  } catch (e) {
    return new Response('Bad signature', { status: 400 });
  }
  if (event.type === 'payment_intent.succeeded') {
    const pi = await stripe.paymentIntents.retrieve(event.data.object.id);   // fresh copy, so the "already emailed" flag is current
    if (pi.metadata?.product === PRODUCT) {
      try { await deliverOnce(pi); } catch (e) { console.error('webhook email', e.message); return new Response('Email failed', { status: 500 }); }  // 500 → Stripe retries
    }
  }
  return new Response('ok');
}
