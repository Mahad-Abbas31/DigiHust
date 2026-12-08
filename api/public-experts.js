import { getPublicExpertsSummary } from '../server/publicExperts.js';
import { applyCors, checkCaller } from './_lib/auth.js';

const CACHE_HEADER = 'public, s-maxage=300, stale-while-revalidate=600';

export default async function handler(req, res) {
  applyCors(req, res, 'GET,OPTIONS');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const denied = checkCaller(req);
  if (denied) {
    res.status(denied.status).json({ error: denied.error });
    return;
  }

  try {
    const summary = await getPublicExpertsSummary();
    res.setHeader('Cache-Control', CACHE_HEADER);
    return res.status(200).json(summary);
  } catch (err) {
    console.error('[public-experts API] Failed:', err?.message);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(500).json({ error: 'unavailable' });
  }
}
