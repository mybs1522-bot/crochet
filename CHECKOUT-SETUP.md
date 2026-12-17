# Card checkout: setup (about 20 minutes)

How it works:

1. A buyer taps any buy button. A pop-up opens with two lines: email, and one card field (number, expiry, CVC). The button says **Get Course + Books**.
2. `api/create-payment-intent.js` creates the $49 payment on the server. The price is set there, so nobody can change it in the browser.
3. Stripe takes the card (including 3-D Secure) and sends the buyer to `thank-you.html`.
4. The thank-you page asks `api/verify.js` to confirm the payment with Stripe. Only then does it show the course and ebook links.
5. The course-access email goes out through **Resend**. The webhook (`api/stripe-webhook.js`) sends it the moment the payment succeeds, even if the buyer closes the tab. The thank-you page is the backup. A flag on the Stripe payment makes sure it is only sent once.
6. The **Resend my access email** button sends it again, only to the buyer's own email, at most 5 times.

No keys are in any file. They live only in your host's environment variables.

## 1. Make a new Stripe secret key (do this first)

The secret key you pasted into the chat should be treated as exposed. In Stripe, go to **Developers → API keys**, click **Roll key** on the secret key, and use the new one below. The publishable key (`pk_live_…`) is meant to be public, so it doesn't need rolling.

## 2. Deploy on Vercel (free)

1. Go to vercel.com and sign in with GitHub. Click **Add New → Project** and import `mybs1522-bot/crochet`. Keep the defaults (Framework: Other) and click Deploy.
2. Go to **Project → Settings → Environment Variables** and add every name from `.env.example`:

| Name | Value |
|---|---|
| `STRIPE_SECRET_KEY` | your **new** `sk_live_…` |
| `STRIPE_PUBLISHABLE_KEY` | your `pk_live_…` |
| `STRIPE_WEBHOOK_SECRET` | from step 3 |
| `RESEND_API_KEY` | from step 4 |
| `MAIL_FROM` | `Learn Crochet with Sana <orders@learncrochet.org>` |
| `SUPPORT_EMAIL` | the address buyers can write to |
| `COURSE_URL` | the link where the course lives |
| `EBOOKS_URL` | the link to the 1,000+ ebooks (for example a Google Drive folder) |
| `SITE_URL` | your site, for example `https://www.learncrochet.org` |
| `PRICE_CENTS` | `4900` |
| `REGULAR_CENTS` | `9900` (price after the launch ends) |
| `LAUNCH_ENDS` | optional real deadline, e.g. `2027-01-15T23:59:00+05:30` |
| `CURRENCY` | `usd` |

3. Redeploy (**Deployments → ⋯ → Redeploy**) so the variables take effect.

## 3. Stripe webhook

Stripe → **Developers → Webhooks → Add endpoint**

- URL: `https://www.learncrochet.org/api/stripe-webhook`
- Event: `payment_intent.succeeded`

Copy the **Signing secret** (`whsec_…`) into `STRIPE_WEBHOOK_SECRET`, then redeploy.

## 4. Resend (the access emails)

1. Create an account at resend.com, then go to **API Keys → Create** and copy it into `RESEND_API_KEY`.
2. Go to **Domains → Add domain** and add the DNS records it shows at your domain registrar. Until a domain is verified, Resend only delivers to your own email address, so real buyers would not get their email.

## 5. Test before taking real money

Use Stripe's test mode first:
1. In Vercel, temporarily set `STRIPE_SECRET_KEY` and `STRIPE_PUBLISHABLE_KEY` to the `sk_test_…` and `pk_test_…` keys, and use a test-mode webhook secret.
2. Pay with card `4242 4242 4242 4242`, any future date and any CVC. Also try `4000 0025 0000 3155` to see the 3-D Secure check.
3. Check that you land on the thank-you page, the links work, the email arrives, and **Resend** sends it again.
4. Switch the keys back to live and redeploy.

## Cut price and countdown

Set `LAUNCH_ENDS` to a real date and the pop-up shows ~~$99~~ **$49** with "Launch price ends in 1d 05h…". When that moment passes, the countdown disappears and the server charges `REGULAR_CENTS` ($99). Leave it empty and the pop-up just shows $49. Because the price really changes, the countdown is true, and that's what keeps it safe with Meta's ad rules and with buyers. To run another sale later, set a new date and redeploy.

## Notes

- **Refunds:** the page promises a 7-day refund. Issue refunds from the Stripe dashboard (Payments → the payment → Refund).
- **The access page link:** it includes the payment ID, so anyone holding it can open the course links. That's fine for a starter. If links get shared widely, move the course to a platform with logins.
- **Payment links:** if you ever set `checkoutUrl` in the page's CONFIG, the buttons go to that link instead of this pop-up.
