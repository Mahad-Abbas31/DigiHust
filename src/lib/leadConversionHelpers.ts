import type { Assignment, Group, GroupId, Lead, Project } from '../types';
import {
  ASSIGNMENT_CURRENCY_OPTIONS,
  DEFAULT_ASSIGNMENT_CURRENCY,
  MAX_ASSIGNMENT_TITLE_LENGTH,
} from './assignmentEditHelpers';

const SUPPORTED_CURRENCIES = new Set(ASSIGNMENT_CURRENCY_OPTIONS.map((c) => c.code));

/**
 * Resolves a lead's division against existing portal groups, falling back cleanly.
 */
export function resolveLeadSquad(
  lead: Pick<Lead, 'suggestedGroupId' | 'groupId' | 'targetGroupId'>,
  groups: Pick<Group, 'id'>[]
): GroupId {
  const candidate = lead.suggestedGroupId || lead.groupId || lead.targetGroupId;
  if (candidate && groups.some((g) => g.id === candidate)) {
    return candidate;
  }
  return (groups[0]?.id as GroupId) || 'tech';
}

/**
 * Builds a concise editable project title from company/client name and division.
 */
export function buildLeadDefaultTitle(
  lead: Pick<Lead, 'clientCompany' | 'companyName' | 'clientName'>,
  squadId: GroupId,
  groups: Pick<Group, 'id' | 'name'>[]
): string {
  const who = (lead.clientCompany || lead.companyName || lead.clientName || 'Client Project').trim();
  const groupName = groups.find((g) => g.id === squadId)?.name || '';
  const divisionShort = groupName.split('&')[0].trim();
  const combined = divisionShort ? `${who} — ${divisionShort}` : who;
  return combined.slice(0, MAX_ASSIGNMENT_TITLE_LENGTH).trim();
}

function detectCurrencyCode(rawText: string, explicitCurrency?: string): string {
  const upperExplicit = (explicitCurrency || '').trim().toUpperCase();
  if (SUPPORTED_CURRENCIES.has(upperExplicit)) return upperExplicit;

  const parenMatch = rawText.match(/\(([A-Z]{3})\)/i);
  if (parenMatch && SUPPORTED_CURRENCIES.has(parenMatch[1].toUpperCase())) {
    return parenMatch[1].toUpperCase();
  }

  const codeMatch = rawText.match(/\b(PKR|USD|EUR|GBP|AED|SAR|CAD|AUD)\b/i);
  if (codeMatch && SUPPORTED_CURRENCIES.has(codeMatch[1].toUpperCase())) {
    return codeMatch[1].toUpperCase();
  }

  if (rawText.includes('A$')) return 'AUD';
  if (rawText.includes('C$')) return 'CAD';
  if (rawText.includes('€')) return 'EUR';
  if (rawText.includes('£')) return 'GBP';
  if (rawText.includes('$')) return 'USD';

  return DEFAULT_ASSIGNMENT_CURRENCY;
}

export interface ParsedLeadBudget {
  amount: string;
  currency: string;
  originalHint?: string;
}

/**
 * Extracts a single concrete budget number and currency from a lead when parseable.
 * Ranges ("$1,000 – $3,000") or vague labels ("Flexible") leave amount empty and return originalHint.
 */
export function parseLeadBudgetForForm(
  lead: Pick<Lead, 'budgetRange' | 'budgetEstimate' | 'currency' | 'brief'>
): ParsedLeadBudget {
  const rawRange = (lead.budgetRange || '').trim();
  const briefBudgetMatch = (lead.brief || '').match(/^Budget:\s*([^\n\r]+)/im);
  const hintSource = rawRange || (briefBudgetMatch ? briefBudgetMatch[1].trim() : '');
  const currency = detectCurrencyCode(hintSource, lead.currency);

  if (rawRange) {
    const stripped = rawRange
      .replace(/\(([A-Z]{3})\)/gi, '')
      .replace(/\b(PKR|USD|EUR|GBP|AED|SAR|CAD|AUD|Rs\.?)\b/gi, '')
      .replace(/A\$|C\$|[$€£,\s]/g, '');

    if (/^\d+(?:\.\d+)?$/.test(stripped)) {
      const n = Number(stripped);
      if (Number.isFinite(n) && n > 0) {
        return { amount: String(n), currency };
      }
    }

    return {
      amount: '',
      currency,
      originalHint: hintSource || rawRange,
    };
  }

  if (typeof lead.budgetEstimate === 'number' && Number.isFinite(lead.budgetEstimate) && lead.budgetEstimate > 0) {
    return {
      amount: String(lead.budgetEstimate),
      currency,
    };
  }

  return {
    amount: '',
    currency,
    originalHint: hintSource || undefined,
  };
}

/**
 * Detects emails or phone numbers accidentally left in scope text so managers get a non-blocking reminder.
 */
export function hasContactInfoInScope(text: string): boolean {
  const cleaned = (text || '').trim();
  if (!cleaned) return false;

  if (/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(cleaned)) {
    return true;
  }

  // Strip calendar dates so YYYY-MM-DD never looks like a phone pattern
  const withoutDates = cleaned.replace(/\b\d{4}-\d{2}-\d{2}\b/g, ' ');
  return (
    /\+\d[\d\s().-]{6,}\d/.test(withoutDates) ||
    /\b0?\d{3}[\s.-]\d{3}[\s.-]\d{4}\b/.test(withoutDates) ||
    /\b\d{8,15}\b/.test(withoutDates)
  );
}

/**
 * Validates optional payment split & external deposit fields used when saving a Project record.
 */
export function validatePaymentSplit(
  externalCostRaw: string,
  splitMgmt: number,
  splitLeader: number,
  splitFreelancer: number
): string | undefined {
  const cleanExt = externalCostRaw.trim();
  if (cleanExt) {
    const num = Number(cleanExt.replace(/,/g, ''));
    if (!Number.isFinite(num) || num < 0) {
      return 'External costs must be 0 or greater.';
    }
  }
  const sum = Number(splitMgmt) + Number(splitLeader) + Number(splitFreelancer);
  if (!Number.isFinite(sum) || Math.abs(sum - 100) > 0.1) {
    return 'Management, team lead, and specialist splits must equal 100%.';
  }
  if (splitMgmt < 0 || splitLeader < 0 || splitFreelancer < 0) {
    return 'Split percentages cannot be negative.';
  }
  return undefined;
}

export function findLinkedProjectForLead(
  lead: Pick<Lead, 'id' | 'projectId'>,
  projects: readonly Project[]
): Project | undefined {
  if (lead.projectId) {
    const byId = projects.find((p) => p.id === lead.projectId);
    if (byId) return byId;
  }
  return projects.find((p) => p.leadId === lead.id);
}

export function findLinkedAssignmentForLead(
  lead: Pick<Lead, 'id' | 'projectId' | 'assignmentId'>,
  projects: readonly Project[],
  assignments: readonly Assignment[]
): Assignment | undefined {
  if (lead.assignmentId) {
    const byId = assignments.find((a) => a.id === lead.assignmentId);
    if (byId) return byId;
  }
  const byLead = assignments.find((a) => a.leadId === lead.id);
  if (byLead) return byLead;

  const linkedProject = findLinkedProjectForLead(lead, projects);
  if (linkedProject) {
    return assignments.find((a) => a.projectId === linkedProject.id);
  }
  return undefined;
}
