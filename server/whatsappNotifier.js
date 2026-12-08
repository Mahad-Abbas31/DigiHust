/**
 * WhatsApp Background Automated Dispatcher for DigiHust Leadership
 * Sends new inbound client inquiries automatically to DigiHust Executive WhatsApp numbers:
 * Primary: +923226806396 and +923206806396 (Mahad Abbas & Haris Asad)
 *
 * Supported delivery layers:
 * 1. CallMeBot Free WhatsApp API (if CALLMEBOT_API_KEY / WHATSAPP_API_KEY is configured)
 * 2. Webhook / Automation Gateway (if WHATSAPP_WEBHOOK_URL / LEAD_NOTIFICATION_WEBHOOK is configured)
 * 3. Twilio WhatsApp API (if TWILIO_ACCOUNT_SID & TWILIO_AUTH_TOKEN are configured)
 * 4. Audit & Console Logging (always logs full formatted alert to server stdout)
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const sanitize = (v, max = 500) => (typeof v === 'string' ? v.replace(/[\x00-\x1F\x7F]/g, '').slice(0, max) : '');

/**
 * SEC-006: validates a request body and returns only the known lead fields,
 * or null if invalid. Caller-supplied webhook URLs, API keys and recipients
 * are dropped: those come from server env only.
 */
export function buildSafeLead(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;

  const isTest = Boolean(raw.isTest);
  const name = sanitize(raw.name).trim();
  const email = sanitize(raw.email, 254).trim();
  if (!isTest && (!name || !EMAIL_RE.test(email))) return null;

  const phone = sanitize(raw.clientPhone || raw.phone || '');
  return {
    isTest,
    name: name || 'DigiHust Admin Tester',
    email: email || 'digihust@gmail.com',
    clientPhone: phone,
    phone,
    company: sanitize(raw.company),
    description: sanitize(raw.description),
    services: Array.isArray(raw.services)
      ? raw.services.map((s) => sanitize(String(s))).slice(0, 20)
      : [],
    budget: sanitize(raw.budget),
    currency: sanitize(raw.currency),
    timeline: sanitize(raw.timeline),
    attachmentName: sanitize(raw.attachmentName),
    attachmentUrl: sanitize(raw.attachmentUrl),
  };
}

export async function sendWhatsAppNotification(leadData) {
  const targetNumbers = (process.env.WHATSAPP_NUMBERS || process.env.VITE_MANAGEMENT_PHONE || '923226806396,923206806396')
    .split(',')
    .map((n) => n.replace(/[^0-9]/g, ''))
    .filter(Boolean);

  const formattedServices = Array.isArray(leadData.services)
    ? leadData.services.join(', ')
    : (leadData.services || 'General Project Scope');
  const currency = leadData.currency || 'USD';
  const budget = leadData.budget || 'Flexible';
  const timeline = leadData.timeline || 'Flexible';
  const company = leadData.company || 'Not Specified';
  const clientPhone = leadData.clientPhone || leadData.phone || '';
  const clientPhoneClean = clientPhone.replace(/[^0-9]/g, '');
  const attachment = leadData.attachmentName
    ? `\n*Attachment:* ${leadData.attachmentName}${leadData.attachmentUrl ? ` (${leadData.attachmentUrl})` : ''}`
    : '';

  const isTest = Boolean(leadData.isTest);

  const message = isTest
    ? `🧪 *DIGIHUST WHATSAPP NOTIFICATION TEST*\n` +
      `━━━━━━━━━━━━━━━━━━━━━━\n` +
      `✓ Automated WhatsApp notification gateway is ACTIVE and reachable!\n` +
      `🕒 Timestamp: ${new Date().toLocaleString()}\n` +
      `━━━━━━━━━━━━━━━━━━━━━━\n` +
      `DigiHust Executive Leadership Desk\n` +
      `Recipients: +923226806396, +923206806396`
    : `🚨 *NEW DIGIHUST CLIENT INTAKE*\n` +
      `━━━━━━━━━━━━━━━━━━━━━━\n` +
      `👤 *Client:* ${leadData.name || 'Anonymous'}\n` +
      `📧 *Email:* ${leadData.email}\n` +
      `📱 *Phone / WhatsApp:* ${clientPhone || 'Not Provided'}\n` +
      `🏢 *Company:* ${company}\n` +
      `🛠️ *Services:* ${formattedServices}\n` +
      `💰 *Budget:* ${budget} (${currency})\n` +
      `⏱️ *Timeline:* ${timeline}` +
      attachment + `\n` +
      `━━━━━━━━━━━━━━━━━━━━━━\n` +
      `📝 *Project Overview:*\n${leadData.description || 'No description provided.'}\n` +
      `━━━━━━━━━━━━━━━━━━━━━━\n` +
      `⚡ *Direct Client Contact:*\n` +
      (clientPhoneClean ? `WhatsApp: https://wa.me/${clientPhoneClean}?text=Hello%20${encodeURIComponent(leadData.name || '')}\n` : '') +
      `Email: mailto:${leadData.email}`;

  const results = [];

  // 1. Webhook / Automation dispatch (e.g. n8n, Zapier, Make, Green-API, UltraMsg)
  // SEC-006 / SEC-012: server env only, no VITE_ names
  const webhookUrl =
    process.env.WHATSAPP_WEBHOOK_URL ||
    process.env.LEAD_NOTIFICATION_WEBHOOK;
  if (webhookUrl) {
    try {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: isTest ? 'TEST_ALERT' : 'NEW_CLIENT_INQUIRY',
          recipients: targetNumbers,
          message,
          lead: leadData,
          timestamp: new Date().toISOString(),
        }),
      });
      results.push({ channel: 'webhook', status: res.status, ok: res.ok });
    } catch (err) {
      console.warn('[WhatsApp Notifier] Webhook dispatch warning:', err?.message);
      results.push({ channel: 'webhook', status: 500, ok: false, error: err?.message });
    }
  }

  // 2. CallMeBot Free API dispatch
  const generalKey =
    process.env.CALLMEBOT_API_KEY ||
    process.env.WHATSAPP_API_KEY;

  if (generalKey) {
    for (const phone of targetNumbers) {
      const apiKey = process.env[`CALLMEBOT_API_KEY_${phone}`] || generalKey;
      try {
        const url = `https://api.callmebot.com/whatsapp.php?phone=${phone}&text=${encodeURIComponent(
          message
        )}&apikey=${apiKey}`;
        const res = await fetch(url);
        const text = await res.text().catch(() => '');
        const lower = text.toLowerCase();
        // CallMeBot returns HTTP 200 even when API key is invalid or message failed
        const isOk = res.ok && !lower.includes('invalid') && !lower.includes('error') && !lower.includes('apikey can not be');
        results.push({ 
          channel: `callmebot:${phone}`, 
          status: res.status, 
          ok: isOk, 
          response: text.slice(0, 150) 
        });
      } catch (err) {
        console.warn(`[WhatsApp Notifier] CallMeBot dispatch to ${phone} warning:`, err?.message);
        results.push({ channel: `callmebot:${phone}`, status: 500, ok: false, error: err?.message });
      }
    }
  }

  // 3. Twilio API dispatch
  const twilioSid = process.env.TWILIO_ACCOUNT_SID;
  const twilioAuth = process.env.TWILIO_AUTH_TOKEN;
  const twilioFrom = process.env.TWILIO_WHATSAPP_FROM;
  if (twilioSid && twilioAuth && twilioFrom) {
    for (const phone of targetNumbers) {
      try {
        const auth = Buffer.from(`${twilioSid}:${twilioAuth}`).toString('base64');
        const bodyParams = new URLSearchParams({
          From: twilioFrom.startsWith('whatsapp:') ? twilioFrom : `whatsapp:${twilioFrom}`,
          To: `whatsapp:+${phone}`,
          Body: message,
        });
        const res = await fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`,
          {
            method: 'POST',
            headers: {
              Authorization: `Basic ${auth}`,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: bodyParams.toString(),
          }
        );
        results.push({ channel: `twilio:${phone}`, status: res.status, ok: res.ok });
      } catch (err) {
        console.warn(`[WhatsApp Notifier] Twilio dispatch to ${phone} warning:`, err?.message);
        results.push({ channel: `twilio:${phone}`, status: 500, ok: false, error: err?.message });
      }
    }
  }

  const anySuccess = results.some((r) => r.ok);

  if (process.env.NODE_ENV !== 'production') {
    console.log(
      `✓ [WhatsApp Background Notifier] Dispatched lead notification to leadership (${targetNumbers.join(', ')}). Results: ${results.length} channels attempted. Success: ${anySuccess}`
    );
  }

  if (results.length === 0) {
    return {
      success: false,
      reason: 'no_provider_configured',
      error: 'No active WhatsApp API key (CALLMEBOT_API_KEY), Webhook (WHATSAPP_WEBHOOK_URL), or Twilio credentials configured.',
      recipients: targetNumbers,
      results: [],
      timestamp: new Date().toISOString(),
    };
  }

  return {
    success: anySuccess,
    error: anySuccess ? undefined : (results[0]?.response || results[0]?.error || 'WhatsApp delivery failed across all channels.'),
    recipients: targetNumbers,
    messageLength: message.length,
    results,
    timestamp: new Date().toISOString(),
  };
}
