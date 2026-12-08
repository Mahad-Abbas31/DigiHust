import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';

// SEC-011: signatures are checked over the raw request bytes.
export const config = { api: { bodyParser: false } };

const SVIX_TOLERANCE_SECONDS = 5 * 60;

function safeEqual(a, b) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// Returns the raw body as a Buffer, or null if only a parsed body is available.
async function readRawBody(req) {
  if (Buffer.isBuffer(req.rawBody)) return req.rawBody;
  if (typeof req.rawBody === 'string') return Buffer.from(req.rawBody);

  if (typeof req[Symbol.asyncIterator] === 'function' && !req.readableEnded) {
    const chunks = [];
    for await (const chunk of req) {
      chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
    }
    if (chunks.length > 0) return Buffer.concat(chunks);
  }

  if (Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === 'string') return Buffer.from(req.body);
  return null;
}

// Svix (Resend): HMAC-SHA256 over `${svix-id}.${svix-timestamp}.${body}`, base64,
// header holds space-separated `v1,<sig>` entries. Secret is `whsec_<base64 key>`.
function verifySvix(rawBody, headers, secret) {
  const id = headers['svix-id'];
  const timestamp = headers['svix-timestamp'];
  const signatures = headers['svix-signature'];
  if (!id || !timestamp || !signatures) return false;

  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > SVIX_TOLERANCE_SECONDS) return false;

  const key = secret.startsWith('whsec_') ? Buffer.from(secret.slice(6), 'base64') : Buffer.from(secret);
  const expected = crypto
    .createHmac('sha256', key)
    .update(Buffer.concat([Buffer.from(`${id}.${timestamp}.`), rawBody]))
    .digest('base64');

  return String(signatures)
    .split(' ')
    .some((entry) => {
      const [version, sig] = entry.split(',');
      return version === 'v1' && typeof sig === 'string' && safeEqual(sig, expected);
    });
}

// Generic: `x-webhook-signature: sha256=<hex HMAC-SHA256 of the raw body>`.
function verifyHexHmac(rawBody, header, secret) {
  if (!header) return false;
  const provided = String(header).replace(/^sha256=/, '');
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  return safeEqual(provided, expected);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const secret = process.env.EMAIL_WEBHOOK_SECRET;
  if (!secret) {
    // SEC-011: fail closed when not configured.
    return res.status(500).json({ error: 'Webhook not configured' });
  }

  const rawBody = await readRawBody(req);
  if (!rawBody) {
    return res.status(400).json({ error: 'Missing request body' });
  }

  const verified = req.headers['svix-signature']
    ? verifySvix(rawBody, req.headers, secret)
    : verifyHexHmac(rawBody, req.headers['x-webhook-signature'], secret);

  if (!verified) {
    return res.status(401).json({ error: 'Invalid webhook signature' });
  }

  let event = {};
  try {
    event = JSON.parse(rawBody.toString('utf8'));
  } catch (_) {
    return res.status(400).json({ error: 'Invalid JSON payload' });
  }
  if (!event || typeof event !== 'object') {
    return res.status(400).json({ error: 'Invalid JSON payload' });
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    return res.status(200).json({ received: true });
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey);

  // Extract event type and recipient email
  const eventType = event.type || event.event || '';
  const recipientEmail = (event.data?.to?.[0] || event.recipient || event.email || '').toLowerCase().trim();

  // Handle Bounces and Complaints (mark account as suppressed)
  if (['email.bounced', 'email.complained', 'bounce', 'spam_complaint'].includes(eventType) && recipientEmail) {
    await adminClient
      .from('legacy_accounts')
      .update({
        status: 'suppressed',
        last_error_code: eventType,
        updated_at: new Date().toISOString()
      })
      .eq('email_normalized', recipientEmail);
  }

  return res.status(200).json({ received: true });
}
