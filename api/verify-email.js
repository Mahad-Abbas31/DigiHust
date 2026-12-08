import { checkEmailAddress } from '../server/emailVerifier.js';
import { applyCors, checkCaller } from './_lib/auth.js';

// Simple in-memory rate limiter
const rateLimitMap = new Map();
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 10; // 10 verifications per minute per IP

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
  // CORS – allowlist only
  applyCors(req, res, 'GET,OPTIONS');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  // Only GET
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  // SEC-006: reject callers outside the Origin allowlist
  const denied = checkCaller(req);
  if (denied) {
    res.status(denied.status).json({ error: denied.error });
    return;
  }

  // Rate limiting
  const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket?.remoteAddress || 'unknown';
  if (isRateLimited(ip)) {
    res.setHeader('Retry-After', '60');
    res.status(429).json({ exists: true, reason: 'rate_limited' });
    return;
  }

  try {
    // SEC-006: domain-level check only; same response whether or not the mailbox exists
    const { status, body } = await checkEmailAddress(req.query?.email);
    return res.status(status).json(body);
  } catch (error) {
    console.error('[verify-email API] Internal error:', error?.message);
    return res.status(503).json({ reason: 'unavailable' });
  }
}
