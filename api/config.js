// The publishable key is safe to show in the browser; it is served from an env var so it can be swapped without editing code.
import { pricing, CURRENCY, json } from './_lib/shop.js';
export function GET() {
  return json({ publishableKey: process.env.STRIPE_PUBLISHABLE_KEY || '', currency: CURRENCY, ...pricing() });
}
