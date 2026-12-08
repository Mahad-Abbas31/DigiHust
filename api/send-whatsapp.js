import { sendWhatsAppNotification, buildSafeLead } from '../server/whatsappNotifier.js';
import { applyCors, requireUser } from './_lib/auth.js';

// Simple in-memory rate limiter (per Vercel instance; use Upstash for distributed)
const rateLimitMap = new Map();
const RATE_LIMIT_WINDOW_MS = 60_000; // 1 minute
const RATE_LIMIT_MAX = 5; // 5 requests per minute per IP

function isRateLimited(ip) {
  const now = Date.now();
  const entry = rateLimitMap.get(ip) || { count: 0, resetAt: now + RATE_LIMIT_WINDOW_MS };
  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + RATE_LIMIT_WINDOW_MS;
  }
  entry.count++;
  rateLimitMap.set(ip, entry);
  return entry.count > RATE_LIMIT_MAX;
}

export default async function handler(req, res) {
  // CORS – allowlist only (not wildcard)
  applyCors(req, res, 'POST,OPTIONS');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  // Only accept POST
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  // SEC-001: require verified Supabase Auth session
  const auth = await requireUser(req);
  if (auth.error) {
    res.status(auth.error.status).json({ success: false, error: auth.error.message });
    return;
  }

  // Rate limiting by IP
  const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket?.remoteAddress || 'unknown';
  if (isRateLimited(ip)) {
    res.setHeader('Retry-After', '60');
    res.status(429).json({ error: 'Too many requests. Please try again later.' });
    return;
  }

  try {
    let leadData = req.body;
    if (typeof leadData === 'string') {
      try { leadData = JSON.parse(leadData); } catch (_) {}
    }

    // SEC-006 / SEC-001: strict schema; test dispatches restricted to management
    const safe = buildSafeLead(leadData);
    if (!safe) {
      return res.status(400).json({ success: false, error: 'Missing or invalid fields: name, email.' });
    }
    if (safe.isTest && !['ceo', 'manager'].includes(auth.roleTier)) {
      return res.status(403).json({ success: false, error: 'Forbidden' });
    }

    const result = await sendWhatsAppNotification(safe);
    return res.status(200).json({ success: Boolean(result.success) });
  } catch (error) {
    console.error('[WhatsApp API] Internal error:', error?.message);
    return res.status(500).json({ success: false, error: 'Internal error.' });
  }
}
