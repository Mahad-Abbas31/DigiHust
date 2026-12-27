import type { Assignment, GroupId, User } from '../types';
import {
  BUDGET_MINIMUMS,
  checkCustomBudgetMinimum,
  formatBudgetMinimum,
} from '../config/budgetMinimums';
import { validateEmailFormat } from './emailVerification';

export const MAX_ASSIGNMENT_TEAM_MEMBERS = 15;
export const MAX_ASSIGNMENT_DELIVERABLES = 15;
export const MAX_ASSIGNMENT_TITLE_LENGTH = 120;
export const MAX_ASSIGNMENT_SCOPE_LENGTH = 2000;
export const MAX_ASSIGNMENT_DELIVERABLE_LENGTH = 120;

export const DELIVERABLE_SUGGESTIONS_BY_SQUAD: Readonly<Record<string, readonly string[]>> = {
  tech: ['Working feature or app', 'Source code', 'Test report', 'Setup and handover notes'],
  creative: ['Design files', 'Exported images', 'Brand or style guide', 'Short demo video'],
  data: ['Dashboard', 'Data report', 'Automation workflow', 'Handover notes'],
  growth: ['Campaign plan', 'Content calendar', 'Ad creatives', 'Monthly report'],
};

/**
 * Returns department-specific deliverable suggestions for known groups, else empty.
 */
export function getDeliverableSuggestionsForSquad(squadId?: string | null): readonly string[] {
  if (!squadId) return [];
  return DELIVERABLE_SUGGESTIONS_BY_SQUAD[squadId] || [];
}

/**
 * Shared validation for an assignment's deliverable items list (max 15 items, 1-120 chars).
 */
export function validateDeliverablesList(list: unknown): string | undefined {
  if (!Array.isArray(list)) {
    return 'Items to deliver must be a list.';
  }
  if (list.length > MAX_ASSIGNMENT_DELIVERABLES) {
    return `You can add up to ${MAX_ASSIGNMENT_DELIVERABLES} items.`;
  }
  const invalidItem = list.some((item) => {
    if (typeof item !== 'string') return true;
    const clean = item.trim();
    return clean.length < 1 || clean.length > MAX_ASSIGNMENT_DELIVERABLE_LENGTH;
  });
  if (invalidItem) {
    return `Each item must be 1-${MAX_ASSIGNMENT_DELIVERABLE_LENGTH} characters.`;
  }
  return undefined;
}

export const DEFAULT_ASSIGNMENT_CURRENCY = 'USD';

export const ASSIGNMENT_CURRENCY_OPTIONS: ReadonlyArray<{ code: string; label: string }> = [
  { code: 'USD', label: 'USD ($)' },
  { code: 'PKR', label: 'PKR (Rs)' },
  { code: 'EUR', label: 'EUR (€)' },
  { code: 'GBP', label: 'GBP (£)' },
  { code: 'AED', label: 'AED (AED)' },
  { code: 'SAR', label: 'SAR (SAR)' },
  { code: 'CAD', label: 'CAD (C$)' },
  { code: 'AUD', label: 'AUD (A$)' },
].filter((opt) => opt.code in BUDGET_MINIMUMS);

const LEGACY_PLACEHOLDER_EMAIL = ['client', 'domain.com'].join('@');

export interface AssignmentEditInput {
  title: string;
  scope: string;
  deadline: string;
  deliverables: string[];
  squad: GroupId;
  assignedLeaderId: string;
  assignedLeaderName: string;
  assignedMemberIds: string[];
  clientName?: string;
  clientCompany?: string;
  clientEmail?: string;
  totalBudget?: number;
  totalBudgetCurrency?: string;
  /** Raw string budget input when validating form submissions directly. */
  rawTotalBudget?: string;
  /** Existing saved deadline on edit so past dates on untouched legacy records stay editable. */
  existingDeadline?: string;
}

export interface AssignmentValidationErrors {
  title?: string;
  squad?: string;
  scope?: string;
  deadline?: string;
  deliverables?: string;
  totalBudget?: string;
  clientEmail?: string;
  assignedMemberIds?: string;
}

/**
 * Clears the historical hardcoded fake email placeholder on read/display/edit without altering DB rows.
 */
export function normalizeLegacyClientEmail(email?: string | null): string {
  const trimmed = (email || '').trim();
  if (!trimmed) return '';
  if (trimmed.toLowerCase() === LEGACY_PLACEHOLDER_EMAIL) return '';
  return trimmed;
}

/**
 * Local calendar YYYY-MM-DD string used for <input type="date" min={today}> and past-date validation.
 */
export function getTodayIsoDate(referenceNow: Date = new Date()): string {
  const y = referenceNow.getFullYear();
  const m = String(referenceNow.getMonth() + 1).padStart(2, '0');
  const d = String(referenceNow.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseLocalDate(raw: string): Date | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    const d = new Date(year, month - 1, day);
    if (
      d.getFullYear() === year &&
      d.getMonth() === month - 1 &&
      d.getDate() === day
    ) {
      return d;
    }
    return null;
  }

  const parsed = Date.parse(trimmed);
  if (!Number.isFinite(parsed)) return null;
  const d = new Date(parsed);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/**
 * Formats an optional assignment budget in its saved currency (falling back to USD for legacy rows).
 */
export function formatAssignmentBudget(
  amount?: number | null,
  currency?: string | null
): string {
  const safeAmount = typeof amount === 'number' && Number.isFinite(amount) ? amount : 0;
  const safeCurrency =
    typeof currency === 'string' && currency.trim()
      ? currency.trim().toUpperCase()
      : DEFAULT_ASSIGNMENT_CURRENCY;

  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: safeCurrency,
      maximumFractionDigits: 0,
    }).format(safeAmount);
  } catch {
    return `${safeCurrency} ${Math.round(safeAmount).toLocaleString('en-US')}`;
  }
}

export function validateOptionalClientEmail(rawEmail?: string | null): string | undefined {
  const cleanEmail = normalizeLegacyClientEmail(rawEmail);
  if (!cleanEmail) return undefined;
  const check = validateEmailFormat(cleanEmail);
  if (!check.isValid) {
    return check.error || 'Enter a valid email address.';
  }
  return undefined;
}

export function validateOptionalBudget(
  rawBudget: string,
  currency: string = DEFAULT_ASSIGNMENT_CURRENCY
): { error?: string; value?: number } {
  const trimmed = (rawBudget || '').trim();
  if (!trimmed) {
    return { value: undefined };
  }

  const check = checkCustomBudgetMinimum(trimmed, currency);
  if (!check.isValid) {
    if (check.reason === 'invalid_number') {
      return { error: 'Budget must be a number greater than 0' };
    }
    return {
      error: `Minimum budget is ${currency} ${formatBudgetMinimum(check.minimum)}.`,
    };
  }

  const normalized = Number(trimmed.replace(/,/g, ''));
  return { value: normalized };
}

export function validateRequiredDeadline(
  rawDeadline: string,
  referenceNow: Date = new Date(),
  allowExistingPastValue?: string
): string | undefined {
  const clean = (rawDeadline || '').trim();
  if (!clean) {
    return 'Choose a deadline.';
  }

  const parsed = parseLocalDate(clean);
  if (!parsed) {
    return 'Enter a valid deadline date.';
  }

  if (allowExistingPastValue && clean === allowExistingPastValue.trim()) {
    return undefined;
  }

  const todayStart = new Date(
    referenceNow.getFullYear(),
    referenceNow.getMonth(),
    referenceNow.getDate()
  ).getTime();

  if (parsed.getTime() < todayStart) {
    return 'Choose today or a future date.';
  }

  return undefined;
}

/**
 * Validates the New Assignment form fields and returns per-field errors.
 */
export function validateAssignmentCreate(
  input: {
    title: string;
    squad: string;
    deadline: string;
    scope: string;
    deliverables?: string[];
    clientEmail?: string;
    budgetText?: string;
    budgetCurrency?: string;
    assignedMemberIds?: string[];
  },
  referenceNow: Date = new Date()
): AssignmentValidationErrors {
  const errors: AssignmentValidationErrors = {};

  const cleanTitle = (input.title || '').trim();
  if (!cleanTitle) {
    errors.title = 'Enter a project title.';
  } else if (cleanTitle.length > MAX_ASSIGNMENT_TITLE_LENGTH) {
    errors.title = `Title must be ${MAX_ASSIGNMENT_TITLE_LENGTH} characters or less.`;
  }

  if (!(input.squad || '').trim()) {
    errors.squad = 'Choose a department.';
  }

  const deadlineErr = validateRequiredDeadline(input.deadline, referenceNow);
  if (deadlineErr) {
    errors.deadline = deadlineErr;
  }

  const cleanScope = (input.scope || '').trim();
  if (!cleanScope) {
    errors.scope = 'Add project details so the team knows what to build.';
  } else if (cleanScope.length > MAX_ASSIGNMENT_SCOPE_LENGTH) {
    errors.scope = `Project details must be ${MAX_ASSIGNMENT_SCOPE_LENGTH} characters or less.`;
  }

  const emailErr = validateOptionalClientEmail(input.clientEmail);
  if (emailErr) {
    errors.clientEmail = emailErr;
  }

  if (input.budgetText !== undefined) {
    const budgetCheck = validateOptionalBudget(
      input.budgetText,
      input.budgetCurrency || DEFAULT_ASSIGNMENT_CURRENCY
    );
    if (budgetCheck.error) {
      errors.totalBudget = budgetCheck.error;
    }
  }

  if (input.deliverables !== undefined) {
    const deliverablesErr = validateDeliverablesList(input.deliverables);
    if (deliverablesErr) {
      errors.deliverables = deliverablesErr;
    }
  }

  if (
    Array.isArray(input.assignedMemberIds) &&
    input.assignedMemberIds.length > MAX_ASSIGNMENT_TEAM_MEMBERS
  ) {
    errors.assignedMemberIds = `Maximum ${MAX_ASSIGNMENT_TEAM_MEMBERS} team members allowed.`;
  }

  return errors;
}

/**
 * Determines whether a user can be picked as a team member in AssignmentTeamPicker.
 * Requires active status, excludes the currently selected Lead, and excludes CEO/management accounts
 * (matching the Create New Assignment member picker policy).
 */
export function isEligibleAssignmentMember(
  user: Pick<User, 'id' | 'status' | 'role' | 'roleTier' | 'isCeoMaster'> | null | undefined,
  leadUserId?: string
): boolean {
  if (!user || !user.id) return false;
  if (user.status && user.status !== 'active') return false;
  if (leadUserId && user.id === leadUserId) return false;

  if (
    user.role === 'management' ||
    user.roleTier === 'ceo' ||
    user.roleTier === 'manager' ||
    user.isCeoMaster === true
  ) {
    return false;
  }

  return true;
}

/**
 * Maps a User record to a display label for picker grouping & chips.
 */
export function getPickerRoleLabel(user: Pick<User, 'role' | 'roleTier'>): string {
  if (user.roleTier === 'specialist') return 'Specialist';
  if (user.roleTier === 'intern' || user.role === 'intern') return 'Intern';
  if (user.roleTier === 'group_leader' || user.role === 'group_leader') return 'Group Leader';
  if (user.roleTier === 'manager' || user.roleTier === 'ceo' || user.role === 'management') {
    return 'Manager';
  }
  if (user.role === 'freelancer') return 'Freelancer';
  return 'Specialist';
}

/**
 * Validates assignment edits and returns a field error dictionary. Empty object means valid.
 */
export function validateAssignmentEdit(
  edits: Partial<AssignmentEditInput>,
  referenceNow: Date = new Date()
): AssignmentValidationErrors {
  const errors: AssignmentValidationErrors = {};

  if (edits.title !== undefined) {
    const cleanTitle = typeof edits.title === 'string' ? edits.title.trim() : '';
    if (!cleanTitle) {
      errors.title = 'Enter a project title.';
    } else if (cleanTitle.length > MAX_ASSIGNMENT_TITLE_LENGTH) {
      errors.title = `Title must be ${MAX_ASSIGNMENT_TITLE_LENGTH} characters or less.`;
    }
  } else {
    errors.title = 'Enter a project title.';
  }

  if (edits.squad !== undefined && !String(edits.squad).trim()) {
    errors.squad = 'Choose a department.';
  }

  if (edits.scope !== undefined) {
    const cleanScope = typeof edits.scope === 'string' ? edits.scope.trim() : '';
    if (!cleanScope) {
      errors.scope = 'Add project details so the team knows what to build.';
    } else if (cleanScope.length > MAX_ASSIGNMENT_SCOPE_LENGTH) {
      errors.scope = `Project details must be ${MAX_ASSIGNMENT_SCOPE_LENGTH} characters or less.`;
    }
  }

  if (edits.deadline !== undefined) {
    const deadlineErr = validateRequiredDeadline(
      typeof edits.deadline === 'string' ? edits.deadline : '',
      referenceNow,
      edits.existingDeadline
    );
    if (deadlineErr) {
      errors.deadline = deadlineErr;
    }
  } else {
    errors.deadline = 'Choose a deadline.';
  }

  if (edits.deliverables !== undefined) {
    const deliverablesErr = validateDeliverablesList(edits.deliverables);
    if (deliverablesErr) {
      errors.deliverables = deliverablesErr;
    }
  }

  if (edits.rawTotalBudget !== undefined) {
    const budgetCheck = validateOptionalBudget(
      edits.rawTotalBudget,
      edits.totalBudgetCurrency || DEFAULT_ASSIGNMENT_CURRENCY
    );
    if (budgetCheck.error) {
      errors.totalBudget = budgetCheck.error;
    }
  } else if (edits.totalBudget !== undefined) {
    const budgetCheck = validateOptionalBudget(
      String(edits.totalBudget),
      edits.totalBudgetCurrency || DEFAULT_ASSIGNMENT_CURRENCY
    );
    if (budgetCheck.error) {
      errors.totalBudget = budgetCheck.error;
    }
  }

  if (edits.clientEmail !== undefined) {
    const emailErr = validateOptionalClientEmail(edits.clientEmail);
    if (emailErr) {
      errors.clientEmail = emailErr;
    }
  }

  if (edits.assignedMemberIds !== undefined) {
    if (edits.assignedMemberIds.length > MAX_ASSIGNMENT_TEAM_MEMBERS) {
      errors.assignedMemberIds = `Maximum ${MAX_ASSIGNMENT_TEAM_MEMBERS} team members allowed.`;
    }
  }

  return errors;
}

export function hasAssignmentEditErrors(errors: AssignmentValidationErrors): boolean {
  return Object.values(errors).some(Boolean);
}

/**
 * Purely merges edited assignment properties onto an existing Assignment without mutating it,
 * dropping unknown extra fields, or altering subTasks, comments, milestones, or deliverable submissions.
 */
export function applyAssignmentEdit<T extends Assignment>(
  existing: T,
  edits: Partial<AssignmentEditInput>
): T {
  const nextBrief = {
    ...existing.sanitizedBrief,
    ...(edits.title !== undefined ? { title: edits.title.trim() } : {}),
    ...(edits.scope !== undefined ? { scope: edits.scope.trim() } : {}),
    ...(edits.deadline !== undefined ? { deadline: edits.deadline.trim() } : {}),
    ...(edits.deliverables !== undefined
      ? { deliverables: edits.deliverables.map((d) => d.trim()).filter(Boolean).slice(0, MAX_ASSIGNMENT_DELIVERABLES) }
      : {}),
  };

  const nextLeaderId =
    edits.assignedLeaderId !== undefined
      ? edits.assignedLeaderId
      : existing.assignedLeaderId;

  let nextLeaderName = existing.assignedLeaderName;
  if (edits.assignedLeaderName !== undefined) {
    nextLeaderName = edits.assignedLeaderName.trim() || 'None';
  } else if (edits.assignedLeaderId !== undefined && !edits.assignedLeaderId) {
    nextLeaderName = 'None';
  }

  const rawMembers =
    edits.assignedMemberIds !== undefined
      ? edits.assignedMemberIds
      : existing.assignedMemberIds || [];

  const dedupedMembers: string[] = [];
  const seen = new Set<string>();
  for (const memberId of rawMembers) {
    if (!memberId || (nextLeaderId && memberId === nextLeaderId) || seen.has(memberId)) {
      continue;
    }
    seen.add(memberId);
    dedupedMembers.push(memberId);
    if (dedupedMembers.length >= MAX_ASSIGNMENT_TEAM_MEMBERS) break;
  }

  return {
    ...existing,
    squad: edits.squad !== undefined ? edits.squad : existing.squad,
    assignedLeaderId: nextLeaderId,
    assignedLeaderName: nextLeaderName,
    assignedMemberIds: dedupedMembers,
    sanitizedBrief: nextBrief,
    ...(edits.clientName !== undefined ? { clientName: edits.clientName.trim() } : {}),
    ...(edits.clientCompany !== undefined ? { clientCompany: edits.clientCompany.trim() } : {}),
    ...(edits.clientEmail !== undefined ? { clientEmail: normalizeLegacyClientEmail(edits.clientEmail) } : {}),
    ...('totalBudget' in edits ? { totalBudget: edits.totalBudget } : {}),
    ...('totalBudgetCurrency' in edits ? { totalBudgetCurrency: edits.totalBudgetCurrency } : {}),
  };
}

/**
 * Formats an assignment leader name for UI display, normalizing empty values
 * and the legacy `'Direct Management'` placeholder to `'None'`.
 */
export function formatAssignmentLeaderName(leaderName?: string | null): string {
  const trimmed = leaderName?.trim();
  if (!trimmed || trimmed === 'Direct Management') {
    return 'None';
  }
  return trimmed;
}
