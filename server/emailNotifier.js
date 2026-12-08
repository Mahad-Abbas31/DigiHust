/**
 * Lead / newsletter notification emails, sent server-side (SEC-012).
 * Used by api/send-email.js (Vercel) and the vite.config.js dev middleware.
 *
 * Delivery:
 * 1. EmailJS REST API (EMAILJS_SERVICE_ID, EMAILJS_PUBLIC_KEY, EMAILJS_PRIVATE_KEY, template IDs)
 * 2. FormSubmit fallback (FORMSUBMIT_ENDPOINT), for lead and newsletter alerts only
 * All IDs, keys, URLs and the alert address come from server env only.
 */

const EMAILJS_SEND_URL = 'https://api.emailjs.com/api/v1.0/email/send';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TYPES = new Set(['lead', 'newsletter', 'client_confirm']);

const sanitize = (v, max = 500) => (typeof v === 'string' ? v.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').slice(0, max) : '');
const httpUrl = (v) => {
  const s = sanitize(v, 2000).trim();
  return /^https?:\/\//i.test(s) ? s : '';
};

/**
 * Validates a request body and returns only the known fields, or null if invalid.
 * Caller-supplied service/template IDs, keys and recipient addresses are dropped.
 */
export function buildSafeEmailRequest(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const type = raw.type;
  if (!TYPES.has(type)) return null;

  let email = sanitize(raw.email, 254).trim();
  if (type === 'newsletter') email = email.toLowerCase();
  if (!EMAIL_RE.test(email)) return null;

  const name = sanitize(raw.name, 200).trim();
  if (type !== 'newsletter' && !name) return null;

  const phone = sanitize(raw.clientPhone || raw.phone || '', 50);
  const attachmentUrl = httpUrl(raw.attachmentUrl);
  return {
    type,
    name,
    email,
    clientPhone: phone,
    company: sanitize(raw.company, 200),
    services: Array.isArray(raw.services)
      ? raw.services.map((s) => sanitize(String(s), 100)).slice(0, 20)
      : [],
    currency: sanitize(raw.currency, 10),
    budget: sanitize(raw.budget, 100),
    timeline: sanitize(raw.timeline, 100),
    description: sanitize(raw.description, 5000),
    attachmentName: sanitize(raw.attachmentName, 200),
    attachmentUrl,
    submittedAt: sanitize(raw.submittedAt, 60) || new Date().toLocaleString(),
  };
}

function config() {
  const env = process.env;
  return {
    serviceId: env.EMAILJS_SERVICE_ID || '',
    publicKey: env.EMAILJS_PUBLIC_KEY || '',
    privateKey: env.EMAILJS_PRIVATE_KEY || '',
    contactTemplateId: env.EMAILJS_CONTACT_TEMPLATE_ID || '',
    clientConfirmTemplateId: env.EMAILJS_CLIENT_CONFIRM_TEMPLATE_ID || '',
    alertEmail: env.LEAD_ALERT_EMAIL || 'digihust@gmail.com',
    formSubmitEndpoint: env.FORMSUBMIT_ENDPOINT || '',
  };
}

async function sendViaEmailJs(cfg, templateId, templateParams) {
  if (!cfg.serviceId || !cfg.publicKey || !templateId) return false;
  try {
    const body = {
      service_id: cfg.serviceId,
      template_id: templateId,
      user_id: cfg.publicKey,
      template_params: templateParams,
    };
    if (cfg.privateKey) body.accessToken = cfg.privateKey;
    const res = await fetch(EMAILJS_SEND_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      console.warn('[Email Notifier] EmailJS responded', res.status);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('[Email Notifier] EmailJS delivery warning:', err?.message);
    return false;
  }
}

async function sendViaFormSubmit(cfg, fields, origin) {
  if (!cfg.formSubmitEndpoint) return false;
  try {
    const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
    if (origin) headers.Referer = `${origin}/`;
    const res = await fetch(cfg.formSubmitEndpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(fields),
    });
    if (!res.ok) return false;
    const data = await res.json().catch(() => ({}));
    return data?.success === 'true' || data?.success === true;
  } catch (err) {
    console.warn('[Email Notifier] FormSubmit fallback warning:', err?.message);
    return false;
  }
}

/** Sends the email for a request built by buildSafeEmailRequest. Returns { success }. */
export async function sendNotificationEmail(req, { origin } = {}) {
  const cfg = config();
  const services = req.services.join(', ');
  const phone = req.clientPhone || 'Not Specified';
  const attachmentInfo = req.attachmentName
    ? `${req.attachmentName}${req.attachmentUrl ? ` (${req.attachmentUrl})` : ''}`
    : 'None Attached';

  if (req.type === 'client_confirm') {
    // The contact template is bound to the management inbox; reusing it would
    // send the admin a duplicate. Without a dedicated template, EmailJS
    // Auto-Reply handles the client confirmation.
    if (!cfg.clientConfirmTemplateId || cfg.clientConfirmTemplateId === cfg.contactTemplateId) {
      return { success: true };
    }
    const sent = await sendViaEmailJs(cfg, cfg.clientConfirmTemplateId, {
      to_email: req.email,
      to: req.email,
      email: req.email,
      recipient: req.email,
      client_email: req.email,
      client_name: req.name,
      name: req.name,
      reply_to: cfg.alertEmail,
      from_name: 'DigiHust Operations Team',
      company_name: 'DigiHust',
      services,
      budget: req.budget || 'Flexible',
      timeline: req.timeline || 'Flexible',
      message: `Hello ${req.name},\n\nThank you for reaching out to DigiHust! We have successfully received your project inquiry for ${services} with a budget of ${req.budget || 'Flexible'}.\n\nOur dedicated technical squad and engineering leads are currently reviewing your specifications. We will reach back out to you within 24 hours to schedule a short discovery alignment call.\n\nWarm regards,\nDigiHust Operations & Engineering\nhttps://www.digihust.tech`,
      submitted_at: req.submittedAt,
    });
    return { success: sent };
  }

  if (req.type === 'newsletter') {
    const ts = req.submittedAt;
    const sentEmailJs = await sendViaEmailJs(cfg, cfg.contactTemplateId, {
      to_email: cfg.alertEmail,
      admin_email: cfg.alertEmail,
      recipient: cfg.alertEmail,
      reply_to: req.email,
      from_email: req.email,
      email: req.email,
      client_email: req.email,
      client_name: 'Newsletter Subscriber',
      name: 'Newsletter Subscriber',
      from_name: 'DigiHust Footer Newsletter',
      phone: 'N/A',
      client_phone: 'N/A',
      company: 'Newsletter Subscriber',
      services: 'Engineering Playbooks & Digital Insights Newsletter',
      currency: 'USD',
      budget: 'Newsletter',
      timeline: 'Ongoing',
      attachment: 'None',
      attachment_url: '',
      attachment_name: '',
      project_description: `New newsletter subscription received via the website footer.\n\nSubscriber Email: ${req.email}\nTimestamp: ${ts}`,
      message: `A new reader has subscribed to the DigiHust Newsletter from the website footer.\n\nSubscriber Email: ${req.email}\nTimestamp: ${ts}`,
      submitted_at: ts,
    });
    // Same as before: the FormSubmit copy is always attempted for newsletter alerts
    const sentFormSubmit = await sendViaFormSubmit(cfg, {
      _subject: `📬 New DigiHust Newsletter Subscriber: ${req.email}`,
      _replyto: req.email,
      _captcha: 'false',
      _template: 'table',
      'Subscriber Email': req.email,
      'Subscription Topic': 'Engineering Playbooks, Case Studies & Insights',
      Source: 'DigiHust Website Footer',
      'Subscribed At': ts,
    }, origin);
    return { success: sentEmailJs || sentFormSubmit };
  }

  // type === 'lead'
  const sent = await sendViaEmailJs(cfg, cfg.contactTemplateId, {
    to_email: cfg.alertEmail,
    admin_email: cfg.alertEmail,
    recipient: cfg.alertEmail,
    reply_to: req.email,
    from_email: req.email,
    email: req.email, // Client's email (read by EmailJS Auto-Reply)
    client_email: req.email,
    client_name: req.name,
    name: req.name,
    from_name: req.name,
    phone,
    client_phone: phone,
    company: req.company || 'Not Specified',
    services,
    currency: req.currency || 'USD',
    budget: req.budget || 'Flexible',
    timeline: req.timeline || 'Flexible',
    attachment: attachmentInfo,
    attachment_url: req.attachmentUrl,
    attachment_name: req.attachmentName,
    project_description: req.description,
    message: `${req.description}\n\n[Client Phone: ${phone}]\n[Attachment: ${attachmentInfo}]`,
    submitted_at: req.submittedAt,
  });
  if (sent) return { success: true };

  const fields = {
    _subject: `🚨 New DigiHust Project Lead: ${req.name} (${req.budget})`,
    _replyto: req.email,
    _captcha: 'false',
    _template: 'table',
    'Client Name': req.name,
    'Client Email': req.email,
    'Client Phone / WhatsApp': phone,
    Company: req.company || 'Not Specified',
    'Services Required': services,
    Budget: req.budget || 'Flexible',
    Currency: req.currency || 'USD',
    'Target Timeline': req.timeline || 'Flexible',
    'Attachment File': attachmentInfo,
    'Project Scope & Description': req.description || '',
    'Submitted At': req.submittedAt,
  };
  if (req.attachmentUrl) fields['Attachment URL'] = req.attachmentUrl;
  return { success: await sendViaFormSubmit(cfg, fields, origin) };
}
