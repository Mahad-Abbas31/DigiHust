import { Lead } from '../types';
import { isPreviewReadOnlySession } from './previewAccounts';
import { supabase } from './supabase';

// SEC-012 / SEC-001: notification emails and WhatsApp alerts are sent by api/* routes;
// attach the Supabase Auth Bearer token when a session exists.
async function postNotification(path: string, body: unknown): Promise<boolean> {
  try {
    const token = (await supabase?.auth.getSession())?.data.session?.access_token;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    const res = await fetch(path, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
    if (!res.ok) return false;
    const json = await res.json().catch(() => ({}));
    return Boolean(json?.success);
  } catch (err: any) {
    console.warn(`API ${path} dispatch notice:`, err?.message);
    return false;
  }
}

export interface LeadNotificationPayload {
  name: string;
  email: string;
  clientPhone?: string;
  phone?: string;
  company?: string;
  services: string[];
  currency?: string;
  budget?: string;
  timeline?: string;
  description: string;
  attachmentName?: string;
  attachmentUrl?: string;
  isTest?: boolean;
}

export const notificationService = {
  /**
   * Generates a direct WhatsApp click-to-chat URL for management to instantly reply to a lead.
   */
  generateWhatsAppReplyUrl(lead: Lead | LeadNotificationPayload, managementPhone: string = '923206806396'): string {
    const cleanPhone = managementPhone.replace(/[^0-9]/g, '');
    const isPayload = !('id' in lead);
    const payload = lead as LeadNotificationPayload;
    const leadObj = lead as Lead;
    const clientName = isPayload ? payload.name : leadObj.clientName;
    const clientEmail = isPayload ? payload.email : leadObj.clientEmail;
    const company = (isPayload ? payload.company : (leadObj.clientCompany || leadObj.companyName)) || 'Not Specified';
    const budget = (isPayload ? payload.budget : (leadObj.budgetRange || String(leadObj.budgetEstimate || 'Flexible'))) || 'Flexible';
    const timeline = lead.timeline || 'Flexible';
    const scope = (isPayload ? payload.description : (leadObj.scopeDescription || leadObj.brief || '')) || '';
    const attachment = lead.attachmentName ? `\n*Attachment:* ${lead.attachmentName}${lead.attachmentUrl ? ` (${lead.attachmentUrl})` : ''}` : '';

    const message = `*🚨 New DigiHust Client Inquiry!*\n\n` +
      `*Client:* ${clientName}\n` +
      `*Email:* ${clientEmail}\n` +
      `*Company:* ${company}\n` +
      `*Budget:* ${budget}\n` +
      `*Timeline:* ${timeline}` +
      attachment + `\n\n` +
      `*Project Overview:*\n${scope}\n\n` +
      `_Action: Respond within 24 hours to schedule discovery alignment._`;

    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
  },

  /**
   * Sends the new-lead alert email to management (server-side via /api/send-email).
   */
  async dispatchLeadEmail(leadData: LeadNotificationPayload): Promise<boolean> {
    if (isPreviewReadOnlySession()) return true;
    const ok = await postNotification('/api/send-email', {
      type: 'lead',
      ...leadData,
      submittedAt: new Date().toLocaleString(),
    });
    if (ok && import.meta.env.DEV) {
      console.log('✓ Lead alert email dispatched to the team');
    }
    return ok;
  },

  /**
   * Sends the new-newsletter-subscriber alert email to management (server-side via /api/send-email).
   */
  async dispatchNewsletterEmail(subscriberEmail: string): Promise<boolean> {
    if (isPreviewReadOnlySession()) return true;
    const ok = await postNotification('/api/send-email', {
      type: 'newsletter',
      email: subscriberEmail.trim().toLowerCase(),
      submittedAt: new Date().toLocaleString(),
    });
    if (ok && import.meta.env.DEV) {
      console.log('✓ Newsletter alert email dispatched');
    }
    return ok;
  },

  /**
   * Sends the confirmation receipt email to the CLIENT (server-side via /api/send-email).
   * Without a dedicated confirmation template on the server, EmailJS Auto-Reply handles it.
   */
  async dispatchClientConfirmationEmail(leadData: LeadNotificationPayload): Promise<boolean> {
    if (isPreviewReadOnlySession()) return true;
    const ok = await postNotification('/api/send-email', {
      type: 'client_confirm',
      ...leadData,
      submittedAt: new Date().toLocaleString(),
    });
    if (ok && import.meta.env.DEV) {
      console.log('✓ Client confirmation email handled');
    }
    return ok;
  },

  /**
   * Sends the automated WhatsApp alert to DigiHust leadership (server-side via /api/send-whatsapp).
   * Provider keys, webhook URL and recipients are server env only (SEC-006 / SEC-012).
   */
  async dispatchLeadWhatsApp(leadData: LeadNotificationPayload): Promise<{ success: boolean; details?: string }> {
    if (isPreviewReadOnlySession()) return { success: true, details: 'preview_noop' };
    const ok = await postNotification('/api/send-whatsapp', leadData);
    if (ok) {
      if (import.meta.env.DEV) {
        console.log('✓ Automated Background WhatsApp Dispatched to DigiHust Leadership');
      }
      return { success: true };
    }
    return {
      success: false,
      details: 'WhatsApp alert not confirmed. Check the server provider settings (CALLMEBOT_API_KEY, WHATSAPP_WEBHOOK_URL or TWILIO_*) in the hosting environment.',
    };
  },
};
