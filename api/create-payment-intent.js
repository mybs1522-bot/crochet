import { stripe, pricing, CURRENCY, PRODUCT, json, validEmail } from './_lib/shop.js';

export async function POST(request) {
  let body;
  try { body = await request.json(); } catch { return json({ error: 'Bad request' }, 400); }
  const email = String(body.email || '').trim().toLowerCase();
  const name = String(body.name || '').trim().slice(0, 80);
  if (!validEmail(email)) return json({ error: 'Please enter a valid email address.' }, 400);
  try {
    const pi = await stripe.paymentIntents.create({
      amount: pricing().amount,
      currency: CURRENCY,
      payment_method_types: ['card'],
      receipt_email: email,
      description: 'Learn Crochet with Sana: course + 1,000+ pattern ebooks',
      metadata: { product: PRODUCT, email, name }
    });
    return json({ clientSecret: pi.client_secret });
  } catch (e) {
    console.error('create-payment-intent', e.message);
    return json({ error: 'Payment could not be started. Please try again.' }, 500);
  }
}
