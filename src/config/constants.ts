/**
 * CODE-003: data-layer fallback values used by `src/lib/dbService.ts` when a
 * record is missing a field. Kept in one place so they can be changed (or
 * moved to the `settings` row) without hunting through the mappers.
 */
import type { UserRoleTier } from '../types';

/** Fallback user ids for records with no owner / leader / member set. */
export const FALLBACK_OWNER_USER_ID = 'usr-ceo-1';
export const FALLBACK_LEADER_USER_ID = 'usr-leader-1';
export const FALLBACK_MEMBER_USER_ID = 'usr-member-1';

/** Fallback `users.member_id` when a user row has none (column is NOT NULL). */
export const FALLBACK_MEMBER_ID = 'DGH2600167';

/** Fallback author shown on announcements with no author data. */
export const FALLBACK_AUTHOR_NAME = 'Mahad Abbas';
export const FALLBACK_AUTHOR_ROLE: UserRoleTier = 'ceo';

/** Default signatory and contact block printed on certificates. */
export const CERTIFICATE_DEFAULTS = {
  signatoryName: 'Mahad Abbas',
  signatoryTitle: 'Founder & CEO',
  watermarkText: 'DigiHust',
  contactEmail: 'contact@digihust.com',
  contactPhone: '+92 300 1234567',
  contactAddress: 'Islamabad / Global Remote Operations',
} as const;

/** `leads.status` value stored in the DB for a new lead (app stage: 'new_lead'). */
export const DB_LEAD_STATUS_NEW = 'new';
