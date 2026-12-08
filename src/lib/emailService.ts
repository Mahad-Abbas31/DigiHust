import emailjs from '@emailjs/browser';
import { isPreviewReadOnlySession } from './previewAccounts';

export interface EmailDispatchResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

const EMAILJS_SERVICE_ID = import.meta.env.VITE_EMAILJS_SERVICE_ID || '';
const EMAILJS_ASSIGNMENT_TEMPLATE_ID =
  import.meta.env.VITE_EMAILJS_ASSIGNMENT_TEMPLATE_ID || import.meta.env.VITE_EMAILJS_TEMPLATE_ID || '';
const EMAILJS_PUBLIC_KEY = import.meta.env.VITE_EMAILJS_PUBLIC_KEY || '';

export const emailService = {
  /**
   * Dispatches an assignment notification email using EmailJS.
   */
  async sendAssignmentNotificationEmail(
    recipientEmail: string,
    recipientName: string,
    assignmentTitle: string
  ): Promise<EmailDispatchResult> {
    if (isPreviewReadOnlySession()) {
      return { success: true, messageId: 'preview_noop' };
    }
    const cleanEmail = recipientEmail.trim().toLowerCase();
    if (import.meta.env.DEV) {
      console.log(`[DigiHust Mailer] Dispatching assignment notification for "${assignmentTitle}"`);
    }

    if (EMAILJS_SERVICE_ID && EMAILJS_ASSIGNMENT_TEMPLATE_ID && EMAILJS_PUBLIC_KEY) {
      try {
        const templateParams = {
          to_email: cleanEmail,
          to_name: recipientName,
          assignment_title: assignmentTitle,
          message: `A new assignment "${assignmentTitle}" has been published in the DigiHust Portal. Please log in to view the details.`
        };
        const response = await emailjs.send(
          EMAILJS_SERVICE_ID,
          EMAILJS_ASSIGNMENT_TEMPLATE_ID,
          templateParams,
          EMAILJS_PUBLIC_KEY
        );
        return { success: true, messageId: response.text };
      } catch (error: any) {
        return { success: false, error: error.message };
      }
    } else {
      console.warn('[DigiHust Mailer] EmailJS not configured. Simulating assignment email dispatch.');
      return new Promise((resolve) => {
        setTimeout(() => resolve({ success: true, messageId: 'sim_assignment_email' }), 600);
      });
    }
  },
};
