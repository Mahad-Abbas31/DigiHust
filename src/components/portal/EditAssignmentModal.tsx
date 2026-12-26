import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { Assignment, Group, GroupId, User } from '../../types';
import {
  ASSIGNMENT_CURRENCY_OPTIONS,
  AssignmentEditInput,
  AssignmentValidationErrors,
  DEFAULT_ASSIGNMENT_CURRENCY,
  MAX_ASSIGNMENT_SCOPE_LENGTH,
  MAX_ASSIGNMENT_TITLE_LENGTH,
  getPickerRoleLabel,
  getTodayIsoDate,
  hasAssignmentEditErrors,
  normalizeLegacyClientEmail,
  validateAssignmentEdit,
  validateOptionalBudget,
} from '../../lib/assignmentEditHelpers';
import { PortalModal } from './ui';
import { AssignmentTeamPicker } from './AssignmentTeamPicker';
import { DeliverablesBuilder } from './DeliverablesBuilder';

export type EditAssignmentFocusSection = 'basics' | 'team' | 'deliverables';

export interface EditAssignmentModalProps {
  open: boolean;
  assignment: Assignment | null;
  groups: Group[];
  users: User[];
  canEditClientInfo: boolean;
  initialSection?: EditAssignmentFocusSection;
  onClose: () => void;
  onSave: (
    assignmentId: string,
    edits: Partial<AssignmentEditInput>
  ) => Promise<{ ok: boolean; error?: string }>;
  onErrorToast: (message: string) => void;
  onSuccessToast: (message: string) => void;
}

interface DraftSnapshot {
  title: string;
  scope: string;
  deadline: string;
  deliverables: string[];
  squad: GroupId;
  assignedLeaderId: string;
  assignedMemberIds: string[];
  clientName: string;
  clientCompany: string;
  clientEmail: string;
  totalBudget: string;
  totalBudgetCurrency: string;
}

function buildInitialDraft(assignment: Assignment): DraftSnapshot {
  return {
    title: assignment.sanitizedBrief?.title || '',
    scope: assignment.sanitizedBrief?.scope || '',
    deadline: assignment.sanitizedBrief?.deadline || '',
    deliverables: [...(assignment.sanitizedBrief?.deliverables || [])],
    squad: assignment.squad || 'tech',
    assignedLeaderId: assignment.assignedLeaderId || '',
    assignedMemberIds: [...(assignment.assignedMemberIds || [])],
    clientName: assignment.clientName || '',
    clientCompany: assignment.clientCompany || '',
    clientEmail: normalizeLegacyClientEmail(assignment.clientEmail),
    totalBudget:
      typeof assignment.totalBudget === 'number' &&
      Number.isFinite(assignment.totalBudget) &&
      assignment.totalBudget > 0
        ? String(assignment.totalBudget)
        : '',
    totalBudgetCurrency: assignment.totalBudgetCurrency || DEFAULT_ASSIGNMENT_CURRENCY,
  };
}

function normalizeForCompare(d: DraftSnapshot): string {
  return JSON.stringify({
    title: d.title.trim(),
    scope: d.scope.trim(),
    deadline: d.deadline.trim(),
    deliverables: d.deliverables.map((s) => s.trim()),
    squad: d.squad,
    assignedLeaderId: d.assignedLeaderId,
    assignedMemberIds: d.assignedMemberIds,
    clientName: d.clientName.trim(),
    clientCompany: d.clientCompany.trim(),
    clientEmail: d.clientEmail.trim(),
    totalBudget: d.totalBudget.trim(),
    totalBudgetCurrency: d.totalBudgetCurrency,
  });
}

export const EditAssignmentModal: React.FC<EditAssignmentModalProps> = ({
  open,
  assignment,
  groups,
  users,
  canEditClientInfo,
  initialSection = 'basics',
  onClose,
  onSave,
  onErrorToast,
  onSuccessToast,
}) => {
  const [title, setTitle] = useState('');
  const [scope, setScope] = useState('');
  const [deadline, setDeadline] = useState('');
  const [deliverables, setDeliverables] = useState<string[]>([]);

  const [squad, setSquad] = useState<GroupId>('tech');
  const [assignedLeaderId, setAssignedLeaderId] = useState('');
  const [assignedMemberIds, setAssignedMemberIds] = useState<string[]>([]);

  const [clientName, setClientName] = useState('');
  const [clientCompany, setClientCompany] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [totalBudget, setTotalBudget] = useState('');
  const [totalBudgetCurrency, setTotalBudgetCurrency] = useState(DEFAULT_ASSIGNMENT_CURRENCY);

  const [errors, setErrors] = useState<AssignmentValidationErrors>({});
  const [saving, setSaving] = useState(false);

  const teamSectionRef = useRef<HTMLDivElement>(null);
  const deliverablesSectionRef = useRef<HTMLDivElement>(null);
  const teamPickerFocusId = 'edit-assignment-team-picker';
  const deliverablesFocusId = 'edit-deliverables-new-item';

  const initialSerialized = useMemo(
    () => (assignment ? normalizeForCompare(buildInitialDraft(assignment)) : ''),
    [assignment]
  );

  useEffect(() => {
    if (!open || !assignment) return;
    const snap = buildInitialDraft(assignment);
    setTitle(snap.title);
    setScope(snap.scope);
    setDeadline(snap.deadline);
    setDeliverables(snap.deliverables);
    setSquad(snap.squad);
    setAssignedLeaderId(snap.assignedLeaderId);
    setAssignedMemberIds(snap.assignedMemberIds);
    setClientName(snap.clientName);
    setClientCompany(snap.clientCompany);
    setClientEmail(snap.clientEmail);
    setTotalBudget(snap.totalBudget);
    setTotalBudgetCurrency(snap.totalBudgetCurrency);
    setErrors({});
    setSaving(false);
  }, [open, assignment]);

  useEffect(() => {
    if (!open || (initialSection !== 'team' && initialSection !== 'deliverables')) return;
    const timer = window.setTimeout(() => {
      if (initialSection === 'team') {
        teamSectionRef.current?.scrollIntoView({ block: 'start' });
        const el = document.getElementById(teamPickerFocusId) as HTMLInputElement | null;
        el?.focus();
      } else if (initialSection === 'deliverables') {
        deliverablesSectionRef.current?.scrollIntoView({ block: 'start' });
        const el = document.getElementById(deliverablesFocusId) as HTMLInputElement | null;
        el?.focus();
      }
    }, 60);
    return () => window.clearTimeout(timer);
  }, [open, initialSection]);

  const currentSnapshot: DraftSnapshot = {
    title,
    scope,
    deadline,
    deliverables,
    squad,
    assignedLeaderId,
    assignedMemberIds,
    clientName,
    clientCompany,
    clientEmail,
    totalBudget,
    totalBudgetCurrency,
  };

  const isDirty = Boolean(assignment) && normalizeForCompare(currentSnapshot) !== initialSerialized;

  const eligibleLeaders = useMemo(() => {
    return (users || [])
      .filter((u) => {
        if (!u || !u.id) return false;
        if (u.status && u.status !== 'active') return false;
        return (
          u.role === 'group_leader' ||
          u.roleTier === 'group_leader' ||
          u.roleTier === 'manager' ||
          u.role === 'management'
        );
      })
      .sort((a, b) => {
        const aInSquad = a.groupId === squad ? 0 : 1;
        const bInSquad = b.groupId === squad ? 0 : 1;
        if (aInSquad !== bInSquad) return aInSquad - bInSquad;
        return a.name.localeCompare(b.name);
      });
  }, [users, squad]);

  if (!assignment) return null;

  const handleAttemptClose = () => {
    if (saving) return;
    if (isDirty && !window.confirm('You have unsaved changes. Discard them?')) {
      return;
    }
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || !isDirty) return;

    const leaderObj = assignedLeaderId
      ? users.find((u) => u.id === assignedLeaderId)
      : null;

    const budgetCheck = validateOptionalBudget(totalBudget, totalBudgetCurrency);

    const edits: Partial<AssignmentEditInput> = {
      title,
      scope,
      deadline,
      existingDeadline: assignment.sanitizedBrief?.deadline || undefined,
      deliverables,
      squad,
      assignedLeaderId,
      assignedLeaderName: leaderObj ? leaderObj.name : 'Direct Management',
      assignedMemberIds: assignedMemberIds.filter(
        (id) => !assignedLeaderId || id !== assignedLeaderId
      ),
      ...(canEditClientInfo
        ? {
            clientName,
            clientCompany,
            clientEmail: normalizeLegacyClientEmail(clientEmail),
            totalBudget: budgetCheck.value,
            totalBudgetCurrency: totalBudget.trim() ? totalBudgetCurrency : undefined,
            rawTotalBudget: totalBudget,
          }
        : {}),
    };

    const nextErrors = validateAssignmentEdit(edits);
    if (hasAssignmentEditErrors(nextErrors)) {
      setErrors(nextErrors);
      const firstErrorFieldId = nextErrors.title
        ? 'edit-asgn-title'
        : nextErrors.scope
          ? 'edit-asgn-scope'
          : nextErrors.deadline
            ? 'edit-asgn-deadline'
            : nextErrors.squad
              ? 'edit-asgn-squad'
              : nextErrors.clientEmail
                ? 'edit-asgn-client-email'
                : nextErrors.totalBudget
                  ? 'edit-asgn-budget'
                  : null;
      if (firstErrorFieldId) {
        window.requestAnimationFrame(() => {
          const el = document.getElementById(firstErrorFieldId);
          el?.focus();
          el?.scrollIntoView({ block: 'nearest' });
        });
      }
      return;
    }

    setErrors({});
    setSaving(true);
    try {
      const res = await onSave(assignment.id, edits);
      if (!res.ok) {
        onErrorToast(res.error || 'Could not save your changes.');
        return;
      }
      onSuccessToast('Changes saved.');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <PortalModal
      open={open}
      onClose={handleAttemptClose}
      labelledBy="edit-assignment-modal-title"
      maxWidthClassName="max-w-2xl"
      panelClassName="dh-profile-dialog"
      panelStyle={{ borderRadius: 'var(--p-modal-radius)', padding: 0 }}
    >
      <div className="dh-profile-dialog__head">
        <div className="min-w-0">
          <h3 id="edit-assignment-modal-title" className="dh-profile-dialog__title">
            Edit assignment
          </h3>
          <p className="dh-profile-dialog__subtitle">
            Update project details, team, deliverables, or client info.
          </p>
        </div>
        <button
          type="button"
          onClick={handleAttemptClose}
          disabled={saving}
          aria-label="Close edit assignment dialog"
          className="dh-profile-dialog__close"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col flex-1 min-h-0">
        <div className="dh-profile-dialog__body">
          {/* Section A: Basics */}
          <div className="space-y-4">
            <div
              className="text-xs font-semibold uppercase tracking-wider"
              style={{ color: 'var(--portal-text-muted)' }}
            >
              Basics
            </div>

            <div>
              <label htmlFor="edit-asgn-title" className="dh-profile-dialog__label">
                Project title <span className="dh-profile-dialog__required">*</span>
              </label>
              <input
                id="edit-asgn-title"
                type="text"
                value={title}
                maxLength={MAX_ASSIGNMENT_TITLE_LENGTH}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (errors.title) setErrors((p) => ({ ...p, title: undefined }));
                }}
                className={`dh-profile-dialog__input ${errors.title ? 'dh-profile-dialog__input--error' : ''}`}
              />
              {errors.title && <p className="dh-profile-dialog__error">{errors.title}</p>}
            </div>

            <div>
              <label htmlFor="edit-asgn-scope" className="dh-profile-dialog__label">
                Project details <span className="dh-profile-dialog__required">*</span>
              </label>
              <textarea
                id="edit-asgn-scope"
                value={scope}
                maxLength={MAX_ASSIGNMENT_SCOPE_LENGTH}
                onChange={(e) => {
                  setScope(e.target.value);
                  if (errors.scope) setErrors((p) => ({ ...p, scope: undefined }));
                }}
                rows={3}
                className={`dh-profile-dialog__textarea ${errors.scope ? 'dh-profile-dialog__input--error' : ''}`}
              />
              <div className="dh-profile-dialog__meta">
                <span>Visible to assigned team members</span>
                <span>{scope.trim().length}/{MAX_ASSIGNMENT_SCOPE_LENGTH}</span>
              </div>
              {errors.scope && <p className="dh-profile-dialog__error">{errors.scope}</p>}
            </div>

            <div>
              <label htmlFor="edit-asgn-deadline" className="dh-profile-dialog__label">
                Deadline <span className="dh-profile-dialog__required">*</span>
              </label>
              <input
                id="edit-asgn-deadline"
                type="date"
                min={getTodayIsoDate()}
                value={deadline}
                onChange={(e) => {
                  setDeadline(e.target.value);
                  if (errors.deadline) setErrors((p) => ({ ...p, deadline: undefined }));
                }}
                className={`dh-profile-dialog__input ${errors.deadline ? 'dh-profile-dialog__input--error' : ''}`}
              />
              {errors.deadline && <p className="dh-profile-dialog__error">{errors.deadline}</p>}
            </div>
          </div>

          {/* Section B: Team */}
          <div
            ref={teamSectionRef}
            className="pt-4 border-t space-y-4"
            style={{ borderColor: 'var(--portal-border)' }}
          >
            <div
              className="text-xs font-semibold uppercase tracking-wider"
              style={{ color: 'var(--portal-text-muted)' }}
            >
              Team
            </div>

            <div className="dh-profile-dialog__row">
              <div>
                <label htmlFor="edit-asgn-squad" className="dh-profile-dialog__label">
                  Department <span className="dh-profile-dialog__required">*</span>
                </label>
                <select
                  id="edit-asgn-squad"
                  value={squad}
                  onChange={(e) => {
                    setSquad(e.target.value as GroupId);
                    if (errors.squad) setErrors((p) => ({ ...p, squad: undefined }));
                  }}
                  className={`dh-profile-dialog__input ${errors.squad ? 'dh-profile-dialog__input--error' : ''}`}
                >
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
                {errors.squad && <p className="dh-profile-dialog__error">{errors.squad}</p>}
              </div>

              <div>
                <label htmlFor="edit-asgn-lead" className="dh-profile-dialog__label">
                  Team lead
                </label>
                <select
                  id="edit-asgn-lead"
                  value={assignedLeaderId}
                  onChange={(e) => {
                    const nextLead = e.target.value;
                    setAssignedLeaderId(nextLead);
                    if (nextLead) {
                      setAssignedMemberIds((prev) => prev.filter((id) => id !== nextLead));
                    }
                  }}
                  className="dh-profile-dialog__input"
                >
                  <option value="">No team lead (manage directly)</option>
                  {eligibleLeaders.map((ldr) => (
                    <option key={ldr.id} value={ldr.id}>
                      {ldr.name} ({getPickerRoleLabel(ldr)} · {ldr.groupId || 'HQ'})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor={teamPickerFocusId} className="dh-profile-dialog__label">
                Team members
              </label>
              <AssignmentTeamPicker
                id={teamPickerFocusId}
                users={users}
                value={assignedMemberIds}
                onChange={(next) => {
                  setAssignedMemberIds(next);
                  if (errors.assignedMemberIds) {
                    setErrors((p) => ({ ...p, assignedMemberIds: undefined }));
                  }
                }}
                excludeUserId={assignedLeaderId}
                disabled={saving}
              />
              {errors.assignedMemberIds && (
                <p className="dh-profile-dialog__error">{errors.assignedMemberIds}</p>
              )}
            </div>
          </div>

          {/* Section C: Key deliverables */}
          <div
            ref={deliverablesSectionRef}
            className="pt-4 border-t"
            style={{ borderColor: 'var(--portal-border)' }}
          >
            <DeliverablesBuilder
              items={deliverables}
              onChangeItems={(next) => {
                setDeliverables(next);
                if (errors.deliverables) {
                  setErrors((prev) => ({ ...prev, deliverables: undefined }));
                }
              }}
              squadId={squad}
              error={errors.deliverables}
              idPrefix="edit-deliverables"
            />
          </div>

          {/* Section D: Client & Budget (CEO & Manager only) */}
          {canEditClientInfo && (
            <div
              className="pt-4 border-t space-y-4"
              style={{ borderColor: 'var(--portal-border)' }}
            >
              <div
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--portal-text-muted)' }}
              >
                Client details (CEO & Manager only)
              </div>

              <div className="dh-profile-dialog__row">
                <div>
                  <label htmlFor="edit-asgn-client-name" className="dh-profile-dialog__label">
                    Client name
                  </label>
                  <input
                    id="edit-asgn-client-name"
                    type="text"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    className="dh-profile-dialog__input"
                  />
                </div>
                <div>
                  <label htmlFor="edit-asgn-client-company" className="dh-profile-dialog__label">
                    Client company
                  </label>
                  <input
                    id="edit-asgn-client-company"
                    type="text"
                    value={clientCompany}
                    onChange={(e) => setClientCompany(e.target.value)}
                    className="dh-profile-dialog__input"
                  />
                </div>
              </div>

              <div className="dh-profile-dialog__row">
                <div>
                  <label htmlFor="edit-asgn-client-email" className="dh-profile-dialog__label">
                    Client email
                  </label>
                  <input
                    id="edit-asgn-client-email"
                    type="email"
                    value={clientEmail}
                    onChange={(e) => {
                      setClientEmail(e.target.value);
                      if (errors.clientEmail) setErrors((p) => ({ ...p, clientEmail: undefined }));
                    }}
                    className={`dh-profile-dialog__input ${errors.clientEmail ? 'dh-profile-dialog__input--error' : ''}`}
                  />
                  {errors.clientEmail && (
                    <p className="dh-profile-dialog__error">{errors.clientEmail}</p>
                  )}
                </div>
                <div>
                  <label htmlFor="edit-asgn-budget" className="dh-profile-dialog__label">
                    Budget (optional)
                  </label>
                  <div className="flex items-center gap-2">
                    <select
                      id="edit-asgn-budget-currency"
                      aria-label="Budget currency"
                      value={totalBudgetCurrency}
                      onChange={(e) => {
                        setTotalBudgetCurrency(e.target.value);
                        if (errors.totalBudget) setErrors((p) => ({ ...p, totalBudget: undefined }));
                      }}
                      className="dh-profile-dialog__input w-32 shrink-0"
                    >
                      {ASSIGNMENT_CURRENCY_OPTIONS.map((opt) => (
                        <option key={opt.code} value={opt.code}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <input
                      id="edit-asgn-budget"
                      type="number"
                      min={0}
                      step="any"
                      placeholder="Optional"
                      value={totalBudget}
                      onChange={(e) => {
                        setTotalBudget(e.target.value);
                        if (errors.totalBudget) setErrors((p) => ({ ...p, totalBudget: undefined }));
                      }}
                      className={`dh-profile-dialog__input flex-1 min-w-0 ${errors.totalBudget ? 'dh-profile-dialog__input--error' : ''}`}
                    />
                  </div>
                  {errors.totalBudget && (
                    <p className="dh-profile-dialog__error">{errors.totalBudget}</p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="dh-profile-dialog__foot">
          <button
            type="button"
            onClick={handleAttemptClose}
            disabled={saving}
            className="dh-profile-dialog__btn dh-profile-dialog__btn--secondary"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || !isDirty}
            className="dh-profile-dialog__btn dh-profile-dialog__btn--primary"
          >
            {saving ? 'Saving...' : 'Save changes'}
          </button>
        </div>
      </form>
    </PortalModal>
  );
};
