/**
 * Site-wide centralized configuration constants
 */

export const LAST_UPDATED = '2026-10-12';
export const LAST_UPDATED_DISPLAY = 'October 12, 2026';

/**
 * LOGIC-006: user id that new public website leads (contact form, newsletter)
 * are assigned to in `leads.assigned_to`. `null` = unassigned.
 */
export const PUBLIC_LEAD_ASSIGNED_TO: string | null = null;

/**
 * LOGIC-007: single inactivity timeout for authenticated portal sessions (30 minutes).
 */
export const SESSION_INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000;

