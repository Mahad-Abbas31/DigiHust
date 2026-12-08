import dns from 'dns';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DNS_NOT_FOUND = new Set(['ENOTFOUND', 'ENODATA', 'NXDOMAIN']);

/** true if the domain has MX records (or an A record), false if it does not exist; throws on transient DNS errors. */
async function domainAcceptsMail(domain) {
  try {
    const mx = await dns.promises.resolveMx(domain);
    if (mx && mx.length > 0) return true;
  } catch (err) {
    if (!DNS_NOT_FOUND.has(err?.code)) throw err;
  }
  try {
    const a = await dns.promises.resolve4(domain);
    return Boolean(a && a.length > 0);
  } catch (err) {
    if (DNS_NOT_FOUND.has(err?.code)) return false;
    throw err;
  }
}

/**
 * SEC-006: domain-level email check (format + MX/A record).
 * It never contacts the mail server, so the response is identical whether or
 * not the mailbox exists. Returns { status, body } for the HTTP layer.
 *
 * @param {string} rawEmail
 * @returns {Promise<{ status: number; body: { exists?: boolean; reason: string; message?: string } }>}
 */
export async function checkEmailAddress(rawEmail) {
  const email = String(rawEmail || '')
    .replace(/[\x00-\x1F\x7F]/g, '')
    .trim()
    .toLowerCase()
    .slice(0, 254);

  if (!email) {
    return { status: 400, body: { exists: false, reason: 'missing_email' } };
  }
  if (!EMAIL_RE.test(email)) {
    return { status: 400, body: { exists: false, reason: 'invalid_format', message: 'Invalid email format.' } };
  }

  const domain = email.split('@')[1];
  try {
    if (!(await domainAcceptsMail(domain))) {
      return {
        status: 200,
        body: {
          exists: false,
          reason: 'no_mail_server',
          message: `The domain "@${domain}" does not exist or has no active mail server.`,
        },
      };
    }
    return { status: 200, body: { exists: true, reason: 'domain_ok', message: 'Email domain verified.' } };
  } catch (_) {
    // Fail closed on the server; the browser keeps its own fallback.
    return { status: 503, body: { reason: 'unavailable' } };
  }
}
