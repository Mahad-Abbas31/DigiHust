import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, X } from 'lucide-react';
import type { Group, GroupId, Lead, Project, SubTask, User } from '../../types';
import {
  DEFAULT_ASSIGNMENT_CURRENCY,
  hasAssignmentEditErrors,
  normalizeLegacyClientEmail,
  validateAssignmentCreate,
  validateOptionalBudget,
  type AssignmentValidationErrors,
} from '../../lib/assignmentEditHelpers';
import {
  checkDeadline,
  formatClientTimelineHint,
  getClientTimeline,
} from '../../lib/leadTimeline';
import {
  buildLeadDefaultTitle,
  findLinkedProjectForLead,
  hasContactInfoInScope,
  parseLeadBudgetForForm,
  resolveLeadSquad,
  validatePaymentSplit,
} from '../../lib/leadConversionHelpers';
import { PortalModal } from './ui';
import { AssignmentFormFields } from './AssignmentFormFields';

export interface ConvertLeadSubmitPayload {
  existingProjectId?: string;
  title: string;
  squad: GroupId;
  leaderId: string;
  leaderName: string;
  selectedMembers: string[];
  deadline: string;
  scope: string;
  deliverables: string[];
  subTasks: SubTask[];
  clientName: string;
  clientEmail: string;
  clientCompany: string;
  totalBudget?: number;
  totalBudgetCurrency?: string;
  requestedTimeline: string;
  externalFee: number;
  splitMgmtPct: number;
  splitLeaderPct: number;
  splitFreelancerPct: number;
}

export interface ConvertLeadSubmitResult {
  ok: boolean;
  step?: 'project' | 'assignment' | 'lead';
  projectId?: string;
  assignmentId?: string;
  error?: string;
}

export interface ConvertLeadToSprintModalProps {
  open: boolean;
  lead: Lead | null;
  groups: Group[];
  users: User[];
  projects: Project[];
  onClose: () => void;
  onSubmit: (
    leadId: string,
    payload: ConvertLeadSubmitPayload
  ) => Promise<ConvertLeadSubmitResult>;
}

export const ConvertLeadToSprintModal: React.FC<ConvertLeadToSprintModalProps> = ({
  open,
  lead,
  groups,
  users,
  projects,
  onClose,
  onSubmit,
}) => {
  const [title, setTitle] = useState('');
  const [squad, setSquad] = useState<GroupId>('tech');
  const [leaderId, setLeaderId] = useState('');
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [deadline, setDeadline] = useState('');
  const [lateConfirmChecked, setLateConfirmChecked] = useState(false);

  const [clientName, setClientName] = useState('');
  const [clientCompany, setClientCompany] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [totalBudget, setTotalBudget] = useState('');
  const [totalBudgetCurrency, setTotalBudgetCurrency] = useState(DEFAULT_ASSIGNMENT_CURRENCY);
  const [budgetHint, setBudgetHint] = useState<string | undefined>(undefined);

  const [scope, setScope] = useState('');
  const [deliverables, setDeliverables] = useState<string[]>([]);
  const [steps, setSteps] = useState<SubTask[]>([]);

  const [paymentSplitOpen, setPaymentSplitOpen] = useState(false);
  const [externalCostsRaw, setExternalCostsRaw] = useState('0');
  const [splitMgmt, setSplitMgmt] = useState(20);
  const [splitLeader, setSplitLeader] = useState(10);
  const [splitFreelancer, setSplitFreelancer] = useState(70);
  const [splitError, setSplitError] = useState<string | null>(null);

  const [savedProjectId, setSavedProjectId] = useState<string | undefined>(undefined);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [errors, setErrors] = useState<AssignmentValidationErrors>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open || !lead) return;

    const initialSquad = resolveLeadSquad(lead, groups);
    const linkedProj = findLinkedProjectForLead(lead, projects);
    const defaultTitle =
      linkedProj?.title || buildLeadDefaultTitle(lead, initialSquad, groups);
    const squadLeader = users.find(
      (u) =>
        u.status === 'active' &&
        u.groupId === initialSquad &&
        (u.role === 'group_leader' || u.roleTier === 'group_leader')
    );
    const parsedBudget = parseLeadBudgetForForm(lead);

    setTitle(defaultTitle);
    setSquad(initialSquad);
    setLeaderId(linkedProj?.assignedLeaderId || squadLeader?.id || '');
    setSelectedMembers([]);
    setDeadline('');
    setLateConfirmChecked(false);

    setClientName((lead.clientName || '').trim());
    setClientCompany((lead.clientCompany || lead.companyName || '').trim());
    setClientEmail(normalizeLegacyClientEmail(lead.clientEmail || lead.email));
    setTotalBudget(parsedBudget.amount);
    setTotalBudgetCurrency(parsedBudget.currency);
    setBudgetHint(parsedBudget.originalHint);

    setScope((lead.brief || lead.scopeDescription || '').trim());
    setDeliverables([]);
    setSteps([]);

    setPaymentSplitOpen(false);
    setExternalCostsRaw(
      linkedProj && linkedProj.externalFee > 0 ? String(linkedProj.externalFee) : '0'
    );
    setSplitMgmt(linkedProj?.splitManagementPct ?? 20);
    setSplitLeader(linkedProj?.splitLeaderPct ?? 10);
    setSplitFreelancer(linkedProj?.splitFreelancerPct ?? 70);
    setSplitError(null);

    setSavedProjectId(linkedProj?.id);
    setSubmitError(null);
    setErrors({});
    setSubmitting(false);
  }, [open, lead, groups, users, projects]);

  const squadLeaders = useMemo(
    () =>
      users.filter(
        (u) =>
          u.status === 'active' &&
          (u.role === 'group_leader' ||
            u.role === 'management' ||
            u.roleTier === 'ceo' ||
            u.roleTier === 'manager' ||
            u.roleTier === 'group_leader')
      ),
    [users]
  );

  const clientTimeline = useMemo(() => getClientTimeline(lead), [lead]);
  const deadlineHint = useMemo(
    () => formatClientTimelineHint(clientTimeline),
    [clientTimeline]
  );

  const deadlineStatusNote = useMemo(() => {
    if (!deadline.trim()) return undefined;
    const check = checkDeadline(deadline, clientTimeline);
    if (check.status === 'late') {
      const days = check.daysLate || 1;
      return {
        tone: 'warning' as const,
        text: `This is later than the client asked for (${days} ${days === 1 ? 'day' : 'days'} late).`,
      };
    }
    if (check.status === 'ok') {
      return {
        tone: 'ok' as const,
        text: "Within the client's timeline",
      };
    }
    return undefined;
  }, [deadline, clientTimeline]);

  const isLateDeadline = deadlineStatusNote?.tone === 'warning';
  const scopeHasContact = useMemo(() => hasContactInfoInScope(scope), [scope]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lead || submitting) return;

    const nextErrors = validateAssignmentCreate({
      title,
      squad,
      deadline,
      scope,
      deliverables,
      clientEmail,
      budgetText: totalBudget,
      budgetCurrency: totalBudgetCurrency,
      assignedMemberIds: selectedMembers,
    });

    const nextSplitErr = validatePaymentSplit(
      externalCostsRaw,
      splitMgmt,
      splitLeader,
      splitFreelancer
    );
    if (nextSplitErr) {
      setSplitError(nextSplitErr);
      setPaymentSplitOpen(true);
    } else {
      setSplitError(null);
    }

    if (hasAssignmentEditErrors(nextErrors) || nextSplitErr) {
      setErrors(nextErrors);
      const focusOrder: Array<[keyof AssignmentValidationErrors, string]> = [
        ['title', 'convert-asgn-title'],
        ['clientEmail', 'convert-asgn-client-email'],
        ['totalBudget', 'convert-asgn-budget'],
        ['squad', 'convert-asgn-squad'],
        ['deadline', 'convert-asgn-deadline'],
        ['scope', 'convert-asgn-scope'],
      ];
      for (const [key, fieldId] of focusOrder) {
        if (nextErrors[key]) {
          document.getElementById(fieldId)?.focus();
          break;
        }
      }
      return;
    }

    if (isLateDeadline && !lateConfirmChecked) {
      return;
    }

    const budgetCheck = validateOptionalBudget(totalBudget, totalBudgetCurrency);
    const leaderObj = leaderId ? users.find((u) => u.id === leaderId) : null;
    const extFee = Math.max(0, Number(externalCostsRaw.replace(/,/g, '').trim()) || 0);

    setErrors({});
    setSubmitError(null);
    setSubmitting(true);
    try {
      const result = await onSubmit(lead.id, {
        existingProjectId: savedProjectId,
        title: title.trim(),
        squad,
        leaderId: leaderId || '',
        leaderName: leaderObj ? leaderObj.name : 'Direct Management',
        selectedMembers,
        deadline: deadline.trim(),
        scope: scope.trim(),
        deliverables: deliverables.map((d) => d.trim()).filter(Boolean),
        subTasks: steps,
        clientName: clientName.trim(),
        clientEmail: normalizeLegacyClientEmail(clientEmail),
        clientCompany: clientCompany.trim(),
        totalBudget: budgetCheck.value,
        totalBudgetCurrency:
          budgetCheck.value !== undefined ? totalBudgetCurrency : undefined,
        requestedTimeline: clientTimeline.label,
        externalFee: extFee,
        splitMgmtPct: splitMgmt,
        splitLeaderPct: splitLeader,
        splitFreelancerPct: splitFreelancer,
      });

      if (result.projectId) {
        setSavedProjectId(result.projectId);
      }
      if (!result.ok) {
        setSubmitError(result.error || 'Could not convert this inquiry. Try again.');
        return;
      }
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const isAlreadyConverted =
    lead?.status === 'assigned' || lead?.status === 'in_progress' || lead?.status === 'completed';

  return (
    <PortalModal
      open={Boolean(open && lead)}
      onClose={() => {
        if (!submitting) onClose();
      }}
      labelledBy="lead-convert-modal-title"
      maxWidthClassName="max-w-2xl"
      panelClassName="p-6 sm:p-8 max-h-[90vh] overflow-y-auto"
    >
      {lead && (
        <>
          <div className="flex items-start justify-between gap-4 mb-5">
            <div className="min-w-0">
              <h3
                id="lead-convert-modal-title"
                className="font-display font-bold text-xl"
                style={{ color: 'var(--portal-text)' }}
              >
                {isAlreadyConverted ? 'Create assignment' : 'Convert to sprint'}
              </h3>
              <p className="text-xs mt-1" style={{ color: 'var(--portal-text-muted)' }}>
                Prefilled from {lead.clientName}. Check the details and choose a deadline.
              </p>
            </div>
            <button
              type="button"
              aria-label="Close"
              disabled={submitting}
              onClick={onClose}
              className="p-1.5 rounded-lg cursor-pointer"
              style={{ color: 'var(--portal-text-muted)' }}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <AssignmentFormFields
              idPrefix="convert-asgn"
              groups={groups}
              users={users}
              squadLeaders={squadLeaders}
              title={title}
              onChangeTitle={(v) => {
                setTitle(v);
                if (errors.title) setErrors((p) => ({ ...p, title: undefined }));
              }}
              clientName={clientName}
              onChangeClientName={setClientName}
              clientCompany={clientCompany}
              onChangeClientCompany={setClientCompany}
              clientEmail={clientEmail}
              onChangeClientEmail={(v) => {
                setClientEmail(v);
                if (errors.clientEmail) setErrors((p) => ({ ...p, clientEmail: undefined }));
              }}
              totalBudget={totalBudget}
              onChangeTotalBudget={(v) => {
                setTotalBudget(v);
                if (errors.totalBudget) setErrors((p) => ({ ...p, totalBudget: undefined }));
              }}
              totalBudgetCurrency={totalBudgetCurrency}
              onChangeTotalBudgetCurrency={(v) => {
                setTotalBudgetCurrency(v);
                if (errors.totalBudget) setErrors((p) => ({ ...p, totalBudget: undefined }));
              }}
              budgetHint={budgetHint}
              squad={squad}
              onChangeSquad={(nextSquad) => {
                setSquad(nextSquad);
                if (errors.squad) setErrors((p) => ({ ...p, squad: undefined }));
              }}
              leaderId={leaderId}
              onChangeLeaderId={(nextLead) => {
                setLeaderId(nextLead);
                if (nextLead) {
                  setSelectedMembers((prev) => prev.filter((id) => id !== nextLead));
                }
              }}
              deadline={deadline}
              onChangeDeadline={(v) => {
                setDeadline(v);
                setLateConfirmChecked(false);
                if (errors.deadline) setErrors((p) => ({ ...p, deadline: undefined }));
              }}
              deadlineHint={deadlineHint}
              deadlineStatusNote={deadlineStatusNote}
              lateConfirmChecked={lateConfirmChecked}
              onChangeLateConfirmChecked={setLateConfirmChecked}
              selectedMembers={selectedMembers}
              onChangeSelectedMembers={setSelectedMembers}
              scope={scope}
              onChangeScope={(v) => {
                setScope(v);
                if (errors.scope) setErrors((p) => ({ ...p, scope: undefined }));
              }}
              scopeWarning={
                scopeHasContact ? 'Remove client contact details before saving.' : undefined
              }
              deliverables={deliverables}
              onChangeDeliverables={(next) => {
                setDeliverables(next);
                if (errors.deliverables) setErrors((p) => ({ ...p, deliverables: undefined }));
              }}
              steps={steps}
              onChangeSteps={setSteps}
              errors={errors}
              disabled={submitting}
              extraContent={
                <div
                  className="border rounded-2xl overflow-hidden"
                  style={{
                    borderColor: 'var(--portal-border)',
                    backgroundColor: 'var(--portal-surface)',
                  }}
                >
                  <button
                    type="button"
                    aria-expanded={paymentSplitOpen}
                    onClick={() => setPaymentSplitOpen((prev) => !prev)}
                    className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left text-xs font-bold uppercase tracking-wider cursor-pointer"
                    style={{ color: 'var(--portal-text-muted)' }}
                  >
                    <span>Payment split (optional)</span>
                    {paymentSplitOpen ? (
                      <ChevronDown className="w-4 h-4 shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 shrink-0" />
                    )}
                  </button>

                  {paymentSplitOpen && (
                    <div
                      className="px-4 pb-4 pt-3 border-t space-y-3"
                      style={{ borderColor: 'var(--portal-border)' }}
                    >
                      <div>
                        <label
                          htmlFor="convert-asgn-external-costs"
                          className="block text-xs font-medium mb-1"
                          style={{ color: 'var(--portal-text-muted)' }}
                        >
                          External costs / deposit (USD)
                        </label>
                        <input
                          id="convert-asgn-external-costs"
                          type="number"
                          min={0}
                          step="any"
                          value={externalCostsRaw}
                          disabled={submitting}
                          onChange={(e) => {
                            setExternalCostsRaw(e.target.value);
                            if (splitError) setSplitError(null);
                          }}
                          className="w-full border rounded-xl px-3 py-2 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                          style={{
                            backgroundColor: 'var(--portal-input-bg)',
                            borderColor: 'var(--portal-border)',
                            color: 'var(--portal-text)',
                          }}
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-3">
                        <div>
                          <label
                            htmlFor="convert-split-mgmt"
                            className="block text-[11px] font-medium mb-1"
                            style={{ color: 'var(--portal-text-muted)' }}
                          >
                            Management (%)
                          </label>
                          <input
                            id="convert-split-mgmt"
                            type="number"
                            min={0}
                            max={100}
                            step="any"
                            value={splitMgmt}
                            disabled={submitting}
                            onChange={(e) => {
                              setSplitMgmt(Number(e.target.value) || 0);
                              if (splitError) setSplitError(null);
                            }}
                            className="w-full border rounded-xl px-3 py-2 text-xs tabular-nums focus:outline-none"
                            style={{
                              backgroundColor: 'var(--portal-input-bg)',
                              borderColor: 'var(--portal-border)',
                              color: 'var(--portal-text)',
                            }}
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="convert-split-leader"
                            className="block text-[11px] font-medium mb-1"
                            style={{ color: 'var(--portal-text-muted)' }}
                          >
                            Team lead (%)
                          </label>
                          <input
                            id="convert-split-leader"
                            type="number"
                            min={0}
                            max={100}
                            step="any"
                            value={splitLeader}
                            disabled={submitting}
                            onChange={(e) => {
                              setSplitLeader(Number(e.target.value) || 0);
                              if (splitError) setSplitError(null);
                            }}
                            className="w-full border rounded-xl px-3 py-2 text-xs tabular-nums focus:outline-none"
                            style={{
                              backgroundColor: 'var(--portal-input-bg)',
                              borderColor: 'var(--portal-border)',
                              color: 'var(--portal-text)',
                            }}
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="convert-split-team"
                            className="block text-[11px] font-medium mb-1"
                            style={{ color: 'var(--portal-text-muted)' }}
                          >
                            Team (%)
                          </label>
                          <input
                            id="convert-split-team"
                            type="number"
                            min={0}
                            max={100}
                            step="any"
                            value={splitFreelancer}
                            disabled={submitting}
                            onChange={(e) => {
                              setSplitFreelancer(Number(e.target.value) || 0);
                              if (splitError) setSplitError(null);
                            }}
                            className="w-full border rounded-xl px-3 py-2 text-xs tabular-nums focus:outline-none"
                            style={{
                              backgroundColor: 'var(--portal-input-bg)',
                              borderColor: 'var(--portal-border)',
                              color: 'var(--portal-text)',
                            }}
                          />
                        </div>
                      </div>

                      {splitError && (
                        <p className="text-xs" role="alert" style={{ color: 'var(--portal-status-danger)' }}>
                          {splitError}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              }
            />

            {submitError && (
              <p
                role="alert"
                className="p-3 border rounded-xl text-xs font-medium"
                style={{
                  backgroundColor: 'var(--portal-status-danger-soft)',
                  borderColor: 'var(--portal-status-danger)',
                  color: 'var(--portal-status-danger)',
                }}
              >
                {submitError}
              </p>
            )}

            <div
              className="flex items-center justify-end gap-3 pt-4 border-t"
              style={{ borderColor: 'var(--portal-border)' }}
            >
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer"
                style={{
                  borderColor: 'var(--portal-border)',
                  color: 'var(--portal-text-muted)',
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || (isLateDeadline && !lateConfirmChecked)}
                className="px-6 py-2.5 rounded-xl text-xs font-bold shadow-md transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                style={{
                  backgroundColor: 'var(--portal-accent)',
                  color: 'var(--portal-accent-contrast)',
                }}
              >
                {submitting
                  ? 'Saving...'
                  : savedProjectId
                    ? 'Retry assignment creation'
                    : isAlreadyConverted
                      ? 'Create assignment'
                      : 'Convert to sprint'}
              </button>
            </div>
          </form>
        </>
      )}
    </PortalModal>
  );
};
