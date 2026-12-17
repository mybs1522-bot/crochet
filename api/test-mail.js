// TEMPORARY: sends one sample access email so the owner can check delivery from the live site.
// It only sends to the single address whose SHA-256 matches below, so it can't be used to email anyone else.
// Delete this file after the test.
import { sendAccessEmail, json } from './_lib/shop.js';

const ALLOWED = 'bdc9c21832b8193c8dff4b27eba0f1f7b600589504ebf688a9c9078ea9732d9d';
const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');

export async function POST(request) {
  let body;
  try { body = await request.json(); } catch { return json({ error: 'Bad request' }, 400); }
  const to = String(body.to || '').trim().toLowerCase();
  if (await sha(to) !== ALLOWED) return json({ error: 'Not allowed' }, 403);
  try {
    await sendAccessEmail({ id: 'pi_test', metadata: { email: to, name: 'Sana (test)' } });
    return json({ ok: true });
  } catch (e) {
    return json({ error: e.message }, 502);
  }
}
