import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, Copy, Loader2, MoreHorizontal, Pencil, Shield, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Assignment, PipelineStage, GroupId, SubTask, User } from '../../types';
import { PERMISSIONS, sanitizeAssignmentForUser } from '../../lib/permissions';
import { safeUrl } from '../../lib/safeUrl';
import {
  formatChecklistCompletionMeta,
} from '../../lib/checklistProgress';
import {
  ASSIGNMENT_CURRENCY_OPTIONS,
  DEFAULT_ASSIGNMENT_CURRENCY,
  formatAssignmentBudget,
  getPickerRoleLabel,
  getTodayIsoDate,
  hasAssignmentEditErrors,
  normalizeLegacyClientEmail,
  validateAssignmentCreate,
  validateOptionalBudget,
  type AssignmentValidationErrors,
} from '../../lib/assignmentEditHelpers';
import {
  formatAssignmentDueDate,
  formatAssignmentStatusLabel,
} from '../../lib/assignmentCardMeta';
import {
  ASSIGNEE_FILTER_OPTIONS,
  AssigneeRoleFilter,
  assignmentMatchesAssigneeFilter,
  getAssignedPeopleOptions,
} from '../../lib/assignmentFilters';
import { SegmentedPillFilter } from '../ui/SegmentedPillFilter';
import { PageHeader, EmptyState, PortalModal } from './ui';
import { ChecklistBuilder } from './ChecklistBuilder';
import { DeliverablesBuilder } from './DeliverablesBuilder';
import { AssignmentTeamPicker } from './AssignmentTeamPicker';
import { EditAssignmentModal, type EditAssignmentFocusSection } from './EditAssignmentModal';
import { AssignmentSelectorCard } from './AssignmentSelectorCard';
import { AssignmentProgressHero } from './AssignmentProgressHero';

export const AssignmentWorkspace: React.FC = () => {
  const {
    currentUser, currentTier, assignments, users, groups, leads,
    createAssignment, deleteAssignment, updateAssignmentStatus, editAssignment, toggleSubTask,
    updateAssignmentSubTasks,
    addMilestone, toggleMilestone, addAssignmentDeliverable, addAssignmentComment, showToast
  } = useApp();

  const [searchParams] = useSearchParams();
  const requestedAssignmentId = searchParams.get('id');

  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string>(
    () => requestedAssignmentId || assignments[0]?.id || ''
  );

  useEffect(() => {
    if (requestedAssignmentId) {
      setSelectedAssignmentId(requestedAssignmentId);
    }
  }, [requestedAssignmentId]);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [deliverableTitle, setDeliverableTitle] = useState('');
  const [deliverableLink, setDeliverableLink] = useState('');
  const [deliverableNotes, setDeliverableNotes] = useState('');
  const [isSubmittingDeliverable, setIsSubmittingDeliverable] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [isSendingComment, setIsSendingComment] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);

  // Form state for creating assignment (CEO/Manager)
  const [newTitle, setNewTitle] = useState('');
  const [newSquad, setNewSquad] = useState<GroupId>('tech');
  const [newLeaderId, setNewLeaderId] = useState('');
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [newScope, setNewScope] = useState('');
  const [newDeadline, setNewDeadline] = useState('');
  const [newClientName, setNewClientName] = useState('');
  const [newClientEmail, setNewClientEmail] = useState('');
  const [newClientCompany, setNewClientCompany] = useState('');
  const [newTotalBudget, setNewTotalBudget] = useState('');
  const [newTotalBudgetCurrency, setNewTotalBudgetCurrency] = useState(DEFAULT_ASSIGNMENT_CURRENCY);
  const [createErrors, setCreateErrors] = useState<AssignmentValidationErrors>({});
  const [isCreatingAssignment, setIsCreatingAssignment] = useState(false);
  const [newDeliverables, setNewDeliverables] = useState<string[]>([]);
  const [newChecklistSteps, setNewChecklistSteps] = useState<SubTask[]>([]);
  const [isSavingChecklistOrder, setIsSavingChecklistOrder] = useState(false);
  const [savingStepIds, setSavingStepIds] = useState<Set<string>>(() => new Set());
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editModalSection, setEditModalSection] = useState<EditAssignmentFocusSection>('basics');
  const [roleFilter, setRoleFilter] = useState<AssigneeRoleFilter>('all');
  const [assignedPersonId, setAssignedPersonId] = useState<string>('');
  const [overflowMenuOpen, setOverflowMenuOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedClientEmail, setCopiedClientEmail] = useState(false);
  const [addStepFocusSignal, setAddStepFocusSignal] = useState(0);
  const overflowMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!overflowMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOverflowMenuOpen(false);
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (overflowMenuRef.current && !overflowMenuRef.current.contains(e.target as Node)) {
        setOverflowMenuOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [overflowMenuOpen]);

  useEffect(() => {
    setOverflowMenuOpen(false);
  }, [selectedAssignmentId]);

  const usersById = useMemo(() => {
    const map = new Map<string, User>();
    (users || []).forEach((u) => {
      if (u?.id) map.set(u.id, u);
    });
    return map;
  }, [users]);

  const openEditDialog = (section: EditAssignmentFocusSection = 'basics') => {
    setEditModalSection(section);
    setEditModalOpen(true);
  };

  if (!currentUser) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center">
        <p className="text-xs text-[var(--text-muted)]">Loading assignments...</p>
      </div>
    );
  }

  // Filter assignments based on 4-Tier Access Matrix:
  // | CEO & Manager: All assignments
  // | Leader: Assignments where they are assignedLeaderId or squad matches
  // | Member: Assignments where they are inside assignedMemberIds
  const visibleAssignments = (assignments || []).filter((asgn) => {
    if (!asgn) return false;
    if (currentTier === 'ceo' || currentTier === 'manager') return true;
    if (currentTier === 'group_leader') return asgn.assignedLeaderId === currentUser.id || asgn.squad === currentUser.groupId;
    return (asgn.assignedMemberIds || []).includes(currentUser.id);
  });

  const isManagementView =
    currentTier === 'ceo' ||
    currentTier === 'manager' ||
    currentUser.role === 'management' ||
    currentUser.isCeoMaster === true;

  const assignedPeopleOptions = isManagementView
    ? getAssignedPeopleOptions(visibleAssignments, usersById)
    : [];
  const filteredAssignments = isManagementView
    ? visibleAssignments.filter((asgn) =>
        assignmentMatchesAssigneeFilter(
          asgn,
          { roleFilter, personId: assignedPersonId },
          usersById
        )
      )
    : visibleAssignments;
  const hasActiveFilters = roleFilter !== 'all' || assignedPersonId !== '';
  const clearFilters = () => {
    setRoleFilter('all');
    setAssignedPersonId('');
  };

  const activeRawAssignment =
    filteredAssignments.find((a) => a.id === selectedAssignmentId) ||
    filteredAssignments[0] ||
    null;
  const activeAssignment = activeRawAssignment ? sanitizeAssignmentForUser(activeRawAssignment, currentUser) : null;

  const isAssignedLeader = activeRawAssignment?.assignedLeaderId === currentUser.id;
  const canManageSubtasks = PERMISSIONS.canManageProjectSubtasks(currentTier, isAssignedLeader);
  const canTickChecklist = PERMISSIONS.canTickAssignmentChecklist(
    currentTier,
    currentUser,
    activeRawAssignment
  );
  const canViewClientInfo = PERMISSIONS.canViewFullClientRecord(currentTier);

  // Candidate leaders for squad
  const squadLeaders = users.filter(u => u.groupId === newSquad && u.role === 'group_leader');

  const todayIso = getTodayIsoDate();

  const handleCreateAssignmentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCreatingAssignment) return;

    const nextErrors = validateAssignmentCreate({
      title: newTitle,
      squad: newSquad,
      deadline: newDeadline,
      scope: newScope,
      deliverables: newDeliverables,
      clientEmail: newClientEmail,
      budgetText: newTotalBudget,
      budgetCurrency: newTotalBudgetCurrency,
      assignedMemberIds: selectedMembers,
    });

    if (hasAssignmentEditErrors(nextErrors)) {
      setCreateErrors(nextErrors);
      const focusOrder: Array<[keyof AssignmentValidationErrors, string]> = [
        ['title', 'create-asgn-title'],
        ['clientEmail', 'create-asgn-client-email'],
        ['totalBudget', 'create-asgn-budget'],
        ['squad', 'create-asgn-squad'],
        ['deadline', 'create-asgn-deadline'],
        ['scope', 'create-asgn-scope'],
      ];
      for (const [key, fieldId] of focusOrder) {
        if (nextErrors[key]) {
          document.getElementById(fieldId)?.focus();
          break;
        }
      }
      return;
    }

    const budgetCheck = validateOptionalBudget(newTotalBudget, newTotalBudgetCurrency);
    const leader = newLeaderId ? users.find(u => u.id === newLeaderId) : null;

    setCreateErrors({});
    setIsCreatingAssignment(true);
    try {
      const res = await createAssignment({
        projectId: `proj-${Date.now()}`,
        clientName: newClientName.trim(),
        clientEmail: normalizeLegacyClientEmail(newClientEmail),
        clientCompany: newClientCompany.trim(),
        totalBudget: budgetCheck.value,
        totalBudgetCurrency: budgetCheck.value !== undefined ? newTotalBudgetCurrency : undefined,
        assignedLeaderId: newLeaderId || '',
        assignedLeaderName: leader ? leader.name : 'Direct Management',
        assignedMemberIds: selectedMembers,
        squad: newSquad,
        status: 'assigned',
        sanitizedBrief: {
          title: newTitle.trim(),
          scope: newScope.trim(),
          deliverables: newDeliverables.map((d) => d.trim()).filter(Boolean),
          deadline: newDeadline.trim(),
          referenceFiles: ['Architecture_Brief.pdf', 'Design_Tokens.md']
        },
        subTasks: newChecklistSteps,
        createdBy: currentUser.name
      });

      if (!res.ok) {
        showToast('Could not save your assignment.', 'error');
        return;
      }

      setNewTitle('');
      setNewSquad('tech');
      setNewLeaderId('');
      setNewDeadline('');
      setNewClientName('');
      setNewClientEmail('');
      setNewClientCompany('');
      setNewTotalBudget('');
      setNewTotalBudgetCurrency(DEFAULT_ASSIGNMENT_CURRENCY);
      setNewScope('');
      setSelectedMembers([]);
      setNewDeliverables([]);
      setNewChecklistSteps([]);
      setCreateErrors({});
      setCreateModalOpen(false);
    } finally {
      setIsCreatingAssignment(false);
    }
  };

  const handleDetailChecklistChange = async (nextSteps: SubTask[]) => {
    if (!activeAssignment) return;
    setIsSavingChecklistOrder(true);
    try {
      const res = await updateAssignmentSubTasks(activeAssignment.id, () => nextSteps);
      if (!res.ok) {
        showToast('Could not save checklist steps.', 'error');
      }
    } finally {
      setIsSavingChecklistOrder(false);
    }
  };

  const handleToggleChecklistStep = async (assignmentId: string, stepId: string) => {
    if (!canTickChecklist || savingStepIds.has(stepId)) return;
    setSavingStepIds((prev) => {
      const next = new Set(prev);
      next.add(stepId);
      return next;
    });
    try {
      const res = await toggleSubTask(assignmentId, stepId);
      if (!res.ok) {
        showToast(
          res.missingFunction
            ? 'This action is not available yet.'
            : 'Could not update this step.',
          'error'
        );
      }
    } finally {
      setSavingStepIds((prev) => {
        const next = new Set(prev);
        next.delete(stepId);
        return next;
      });
    }
  };

  const handleAddDeliverableSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deliverableTitle.trim() || !activeAssignment || isSubmittingDeliverable) return;
    setIsSubmittingDeliverable(true);
    try {
      const res = await addAssignmentDeliverable(
        activeAssignment.id,
        deliverableTitle,
        deliverableLink,
        deliverableNotes
      );
      if (!res.ok) {
        showToast('Could not save your submission.', 'error');
        return;
      }
      setDeliverableTitle('');
      setDeliverableLink('');
      setDeliverableNotes('');
    } finally {
      setIsSubmittingDeliverable(false);
    }
  };

  const handleAddCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAssignment || isSendingComment) return;
    const clean = commentText.trim();
    if (!clean) return;
    if (clean.length > 1000) {
      setCommentError('Message must be 1000 characters or less.');
      return;
    }

    setCommentError(null);
    setIsSendingComment(true);
    try {
      const res = await addAssignmentComment(activeAssignment.id, clean);
      if (!res.ok) {
        const msg = res.missingFunction
          ? 'This action is not available yet.'
          : 'Could not send your message.';
        setCommentError(msg);
        showToast(msg, 'error');
        return;
      }
      setCommentText('');
    } finally {
      setIsSendingComment(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-8 space-y-8">

      {/* Header Banner */}
      <PageHeader
        title="Assignments"
        description={
          isManagementView
            ? 'Manage projects, teams, and client details.'
            : 'Your assigned projects, checklist steps, and team updates.'
        }
        primaryAction={
          PERMISSIONS.canCreateAssignment(currentTier) ? (
            <button
              type="button"
              onClick={() => setCreateModalOpen(true)}
              className="px-3.5 py-2 text-xs font-medium cursor-pointer"
              style={{
                borderRadius: 'var(--portal-radius-sm)',
                backgroundColor: 'var(--portal-accent)',
                color: 'var(--portal-accent-contrast)',
              }}
            >
              New assignment
            </button>
          ) : undefined
        }
      />

      {/* Main Workspace Layout */}
      {visibleAssignments.length === 0 ? (
        <EmptyState
          title="No assignments yet"
          description="No projects are assigned to you right now."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(320px,360px)_minmax(0,1fr)] gap-6 items-start">

          {/* Left Column: Assignment Selector Cards */}
          <div className="space-y-3 min-w-0">
            {isManagementView && (
              <div className="dh-assignments-filter space-y-2.5">
                <SegmentedPillFilter
                  options={ASSIGNEE_FILTER_OPTIONS}
                  value={roleFilter}
                  onChange={(next) => setRoleFilter(next as AssigneeRoleFilter)}
                  ariaLabel="Filter assignments by team role"
                />

                <div className="dh-assignments-filter__person">
                  <label
                    htmlFor="assignments-person-filter"
                    className="text-xs font-medium shrink-0"
                    style={{ color: 'var(--portal-text-muted)' }}
                  >
                    Assigned to
                  </label>
                  <select
                    id="assignments-person-filter"
                    value={assignedPersonId}
                    onChange={(e) => setAssignedPersonId(e.target.value)}
                    className="w-full min-w-0 px-3 py-1.5 text-xs font-medium border cursor-pointer focus:outline-none"
                    style={{
                      backgroundColor: 'var(--portal-input-bg)',
                      borderColor: 'var(--portal-border)',
                      borderRadius: 'var(--portal-radius-sm)',
                      color: 'var(--portal-text)',
                    }}
                  >
                    <option value="">Anyone</option>
                    {assignedPeopleOptions.map((person) => (
                      <option key={person.id} value={person.id}>
                        {person.name} · {person.roleLabel}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div className="text-xs font-medium px-1" style={{ color: 'var(--portal-text-muted)' }}>
              Assignments ({filteredAssignments.length})
            </div>

            {filteredAssignments.length === 0 ? (
              <EmptyState
                title="No matching assignments"
                description="Clear the filters to see all assignments."
                action={
                  hasActiveFilters ? (
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="px-3.5 py-2 text-xs font-medium cursor-pointer"
                      style={{
                        borderRadius: 'var(--portal-radius-sm)',
                        backgroundColor: 'var(--portal-accent)',
                        color: 'var(--portal-accent-contrast)',
                      }}
                    >
                      Clear filters
                    </button>
                  ) : undefined
                }
              />
            ) : (
              filteredAssignments.map((asgn) => {
                const isSelected = asgn.id === activeAssignment?.id;
                const squadObj = groups.find((g) => g.id === asgn.squad);

                return (
                  <AssignmentSelectorCard
                    key={asgn.id}
                    assignment={asgn}
                    squad={squadObj}
                    usersById={usersById}
                    selected={isSelected}
                    showSquadChip={isManagementView}
                    onSelect={() => setSelectedAssignmentId(asgn.id)}
                  />
                );
              })
            )}
          </div>

          {/* Right Column: Detailed Assignment View */}
          {activeAssignment && (
            <div className="dh-assignment-detail space-y-6 min-w-0">
              {(() => {
                const dueMeta = formatAssignmentDueDate(
                  activeAssignment.sanitizedBrief?.deadline,
                  activeAssignment.status
                );
                const squadObj = groups.find((g) => g.id === activeAssignment.squad);
                const squadLabel = squadObj?.name
                  ? squadObj.name.split('&')[0].trim()
                  : activeAssignment.squad;
                const memberUsers = (activeAssignment.assignedMemberIds || [])
                  .map((id) => usersById.get(id))
                  .filter((u): u is User => Boolean(u));
                const visibleAvatars = memberUsers.slice(0, 3);
                const extraAvatars = Math.max(0, memberUsers.length - visibleAvatars.length);
                const isCopied = copiedId === activeAssignment.id;

                return (
                  <>
                    {/* 1. HEADER */}
                    <div
                      className="p-5 border space-y-3"
                      style={{
                        backgroundColor: 'var(--portal-surface)',
                        borderColor: 'var(--portal-border)',
                        borderRadius: '12px',
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="inline-flex items-center h-6 px-2.5 text-xs font-medium border rounded-full"
                            style={{
                              backgroundColor: 'var(--p-surface-subtle)',
                              borderColor: 'var(--portal-border)',
                              color: 'var(--portal-text-secondary)',
                            }}
                          >
                            {formatAssignmentStatusLabel(activeAssignment.status)}
                          </span>
                          {isManagementView && squadLabel && (
                            <span
                              className="inline-flex items-center h-6 px-2.5 text-xs font-medium border rounded-full"
                              style={{
                                backgroundColor: 'var(--p-surface-subtle)',
                                borderColor: 'var(--portal-border)',
                                color: 'var(--portal-text-muted)',
                              }}
                            >
                              {squadLabel}
                            </span>
                          )}
                          {!isManagementView && (
                            <span
                              className="inline-flex items-center h-6 px-2.5 text-xs font-medium border rounded-full"
                              style={{
                                backgroundColor: 'var(--p-surface-subtle)',
                                borderColor: 'var(--portal-border)',
                                color: 'var(--portal-text-muted)',
                              }}
                            >
                              Client details hidden
                            </span>
                          )}
                        </div>

                        {PERMISSIONS.canCreateAssignment(currentTier) && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditDialog('basics')}
                              className="inline-flex items-center gap-1.5 px-3 h-8 border text-xs font-medium cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                              style={{
                                borderRadius: '8px',
                                borderColor: 'var(--portal-border)',
                                color: 'var(--portal-text)',
                              }}
                            >
                              <Pencil className="w-[18px] h-[18px]" />
                              <span>Edit</span>
                            </button>

                            <div ref={overflowMenuRef} className="relative">
                              <button
                                type="button"
                                onClick={() => setOverflowMenuOpen((o) => !o)}
                                aria-label="More assignment actions"
                                aria-haspopup="menu"
                                aria-expanded={overflowMenuOpen}
                                className="inline-flex items-center justify-center w-8 h-8 border cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                                style={{
                                  borderRadius: '8px',
                                  borderColor: 'var(--portal-border)',
                                  color: 'var(--portal-text-secondary)',
                                }}
                              >
                                <MoreHorizontal className="w-[18px] h-[18px]" />
                              </button>

                              {overflowMenuOpen && (
                                <div role="menu" aria-label="Assignment actions" className="dh-portal-overflow-menu">
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      setOverflowMenuOpen(false);
                                      if (
                                        confirm(
                                          `Delete "${activeAssignment.sanitizedBrief.title}"? This cannot be undone.`
                                        )
                                      ) {
                                        deleteAssignment(activeAssignment.id);
                                      }
                                    }}
                                    className="dh-portal-overflow-item"
                                    style={{ color: 'var(--portal-status-danger)' }}
                                  >
                                    <Trash2 className="w-[18px] h-[18px] shrink-0" />
                                    <span>Delete assignment</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      <h2
                        className="font-semibold text-[28px] leading-[34px] line-clamp-2 dh-wrap-anywhere"
                        style={{ color: 'var(--portal-text)' }}
                      >
                        {activeAssignment.sanitizedBrief.title}
                      </h2>

                      <div
                        className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs"
                        style={{ color: 'var(--portal-text-muted)' }}
                      >
                        <div className="inline-flex items-center gap-2">
                          {dueMeta.isOverdue && (
                            <span
                              className="inline-flex items-center h-6 px-2.5 text-xs font-medium rounded-full"
                              style={{
                                backgroundColor: 'var(--portal-overdue-bg)',
                                color: 'var(--portal-overdue-text)',
                              }}
                            >
                              Overdue
                            </span>
                          )}
                          <span
                            className="tabular-nums"
                            style={{
                              color: 'var(--portal-due-date-text)',
                            }}
                          >
                            {dueMeta.label}
                          </span>
                        </div>

                        {memberUsers.length > 0 && (
                          <div className="dh-avatar-stack">
                            {visibleAvatars.map((m) => {
                              const initials = m.name
                                .split(/\s+/)
                                .filter(Boolean)
                                .slice(0, 2)
                                .map((p) => p[0]?.toUpperCase() || '')
                                .join('') || '?';
                              return (
                                <span key={m.id} title={m.name} className="dh-avatar-chip">
                                  {m.avatarUrl ? (
                                    <img src={m.avatarUrl} alt={m.name} className="w-full h-full object-cover" />
                                  ) : (
                                    initials
                                  )}
                                </span>
                              );
                            })}
                            {extraAvatars > 0 && (
                              <span className="dh-avatar-chip dh-avatar-chip--extra">
                                +{extraAvatars}
                              </span>
                            )}
                          </div>
                        )}

                        <div className="inline-flex items-center gap-1 min-w-0 sm:ml-auto">
                          <span className="tabular-nums truncate max-w-[200px]" style={{ color: 'var(--portal-text-muted)' }}>
                            ID: {activeAssignment.id}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              if (typeof navigator !== 'undefined' && navigator.clipboard) {
                                navigator.clipboard.writeText(activeAssignment.id).catch(() => {});
                              }
                              setCopiedId(activeAssignment.id);
                              window.setTimeout(() => setCopiedId((prev) => (prev === activeAssignment.id ? null : prev)), 1400);
                            }}
                            title={isCopied ? 'Copied' : 'Copy ID'}
                            aria-label="Copy ID"
                            className="inline-flex items-center justify-center w-8 h-8 rounded-[8px] cursor-pointer hover:bg-[var(--p-sidebar-pill-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                            style={{ color: isCopied ? 'var(--portal-accent-text)' : 'var(--portal-text-muted)' }}
                          >
                            {isCopied ? <Check className="w-[18px] h-[18px]" /> : <Copy className="w-[18px] h-[18px]" />}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* 2. PROGRESS HERO */}
                    <AssignmentProgressHero
                      assignment={activeAssignment}
                      canManageSubtasks={canManageSubtasks}
                      onAddFirstStep={() => setAddStepFocusSignal((s) => s + 1)}
                    />
                  </>
                );
              })()}

              {/* 3. BODY: Two-column when detail panel >= 900px, stacked 1-column when narrower */}
              <div className="dh-assignment-detail__body">

                {/* Left Top: (a) Scope of Work + (b) Checklist */}
                <div className="dh-assignment-detail__primary space-y-6">
                  {/* (a) SCOPE OF WORK */}
                  <section
                    className="p-5 border"
                    style={{
                      backgroundColor: 'var(--portal-surface)',
                      borderColor: 'var(--portal-border)',
                      borderRadius: '12px',
                    }}
                  >
                    <h4
                      className="text-xs font-semibold uppercase tracking-wider mb-3"
                      style={{ color: 'var(--portal-text-muted)' }}
                    >
                      Project details
                    </h4>
                    <p
                      className="text-[15px] leading-6 dh-wrap-anywhere whitespace-pre-line"
                      style={{ color: 'var(--portal-text-secondary)' }}
                    >
                      {activeAssignment.sanitizedBrief.scope}
                    </p>
                  </section>

                  {/* (b) CHECKLIST */}
                  <section
                    className="p-5 border space-y-3"
                    style={{
                      backgroundColor: 'var(--portal-surface)',
                      borderColor: 'var(--portal-border)',
                      borderRadius: '12px',
                    }}
                  >
                    <h4
                      className="text-xs font-semibold uppercase tracking-wider"
                      style={{ color: 'var(--portal-text-muted)' }}
                    >
                      Steps
                    </h4>

                    {canManageSubtasks ? (
                      <ChecklistBuilder
                        steps={activeAssignment.subTasks}
                        onChangeSteps={handleDetailChecklistChange}
                        disabled={isSavingChecklistOrder}
                        showHeader={false}
                        compactAddMode
                        focusAddSignal={addStepFocusSignal}
                        idPrefix={`detail-${activeAssignment.id}`}
                        renderLeading={(st) => {
                          const isDone = st.status === 'completed';
                          const isSaving = savingStepIds.has(st.id);
                          return (
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={isDone}
                              aria-label={st.title}
                              disabled={!canTickChecklist || isSaving}
                              onClick={() => void handleToggleChecklistStep(activeAssignment.id, st.id)}
                              className="mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                              style={{
                                backgroundColor: isDone ? 'var(--portal-accent)' : 'var(--portal-input-bg)',
                                borderColor: isDone ? 'var(--portal-accent)' : 'var(--portal-border-strong)',
                                color: 'var(--portal-accent-contrast)',
                              }}
                            >
                              {isSaving ? (
                                <Loader2
                                  className="w-[18px] h-[18px] animate-spin"
                                  style={{ color: isDone ? 'var(--portal-accent-contrast)' : 'var(--portal-text-muted)' }}
                                />
                              ) : (
                                isDone && <Check className="w-[18px] h-[18px]" strokeWidth={2.5} />
                              )}
                            </button>
                          );
                        }}
                        renderMeta={(st) => {
                          const metaText = formatChecklistCompletionMeta(st);
                          if (!metaText) return null;
                          return (
                            <p
                              className="text-xs mt-0.5 tabular-nums dh-wrap-anywhere"
                              style={{ color: 'var(--portal-text-muted)' }}
                            >
                              {metaText}
                            </p>
                          );
                        }}
                      />
                    ) : (
                      <div className="space-y-1">
                        {activeAssignment.subTasks.length === 0 ? (
                          <p className="text-xs" style={{ color: 'var(--portal-text-muted)' }}>
                            No checklist steps were added for this assignment.
                          </p>
                        ) : (
                          activeAssignment.subTasks.map((st) => {
                            const isDone = st.status === 'completed';
                            const isSaving = savingStepIds.has(st.id);
                            const metaText = formatChecklistCompletionMeta(st);

                            return (
                              <button
                                key={st.id}
                                type="button"
                                role="checkbox"
                                aria-checked={isDone}
                                aria-label={st.title}
                                disabled={!canTickChecklist || isSaving}
                                onClick={() => void handleToggleChecklistStep(activeAssignment.id, st.id)}
                                className="dh-checklist-row w-full text-left cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                              >
                                <span
                                  aria-hidden="true"
                                  className="dh-checklist-row__leading mt-0.5"
                                >
                                  <span
                                    className="w-5 h-5 rounded border flex items-center justify-center shrink-0"
                                    style={{
                                      backgroundColor: isDone ? 'var(--portal-accent)' : 'var(--portal-input-bg)',
                                      borderColor: isDone ? 'var(--portal-accent)' : 'var(--portal-border-strong)',
                                      color: 'var(--portal-accent-contrast)',
                                    }}
                                  >
                                    {isSaving ? (
                                      <Loader2
                                        className="w-[18px] h-[18px] animate-spin"
                                        style={{ color: isDone ? 'var(--portal-accent-contrast)' : 'var(--portal-text-muted)' }}
                                      />
                                    ) : (
                                      isDone && <Check className="w-[18px] h-[18px]" strokeWidth={2.5} />
                                    )}
                                  </span>
                                </span>

                                <div className="dh-checklist-row__content">
                                  <div
                                    className={`dh-checklist-row__title text-sm font-normal ${
                                      isDone ? 'line-through' : ''
                                    }`}
                                    style={{ color: isDone ? 'var(--portal-text-muted)' : 'var(--portal-text)' }}
                                  >
                                    {st.title}
                                  </div>
                                  {metaText && (
                                    <div
                                      className="text-xs mt-0.5 tabular-nums dh-wrap-anywhere"
                                      style={{ color: 'var(--portal-text-muted)' }}
                                    >
                                      {metaText}
                                    </div>
                                  )}
                                </div>
                              </button>
                            );
                          })
                        )}
                      </div>
                    )}
                  </section>
                </div>

                {/* Right Column: (a) Team, (b) Key Deliverables, (c) Client */}
                <div className="dh-assignment-detail__aside space-y-6">
                  {/* (a) TEAM */}
                  <section
                    className="p-5 border"
                    style={{
                      backgroundColor: 'var(--portal-surface)',
                      borderColor: 'var(--portal-border)',
                      borderRadius: '12px',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <h4
                        className="text-xs font-semibold uppercase tracking-wider"
                        style={{ color: 'var(--portal-text-muted)' }}
                      >
                        Team
                      </h4>
                      {PERMISSIONS.canCreateAssignment(currentTier) && (
                        <button
                          type="button"
                          onClick={() => openEditDialog('team')}
                          className="inline-flex items-center gap-1.5 px-2.5 h-8 text-xs font-medium rounded-[8px] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)] transition-colors hover:bg-[var(--p-sidebar-pill-hover)]"
                          style={{ color: 'var(--portal-accent-text)' }}
                        >
                          <Pencil className="w-[18px] h-[18px]" />
                          <span>Edit team</span>
                        </button>
                      )}
                    </div>

                    <div className="space-y-3 min-w-0">
                      {(() => {
                        const hasExplicitDirectMgmt =
                          !activeAssignment.assignedLeaderId ||
                          activeAssignment.assignedLeaderName === 'Direct Management';
                        const leadUser = !hasExplicitDirectMgmt
                          ? users.find((u) => u.id === activeAssignment.assignedLeaderId)
                          : undefined;

                        if (!leadUser) {
                          const label =
                            activeAssignment.assignedLeaderName &&
                            activeAssignment.assignedLeaderName !== 'Direct Management' &&
                            !hasExplicitDirectMgmt
                              ? activeAssignment.assignedLeaderName
                              : 'Direct Management';
                          return (
                            <div className="flex items-center gap-3">
                              <span
                                aria-hidden="true"
                                className="inline-flex items-center justify-center w-7 h-7 rounded-full border shrink-0"
                                style={{
                                  backgroundColor: 'var(--p-surface-subtle)',
                                  borderColor: 'var(--portal-border)',
                                  color: 'var(--portal-text-secondary)',
                                }}
                              >
                                <Shield className="w-[18px] h-[18px]" />
                              </span>
                              <span className="text-sm font-medium dh-wrap-anywhere min-w-0 flex-1" style={{ color: 'var(--portal-text)' }}>
                                {label}
                              </span>
                            </div>
                          );
                        }

                        const leadInitials = leadUser.name
                          .split(/\s+/)
                          .filter(Boolean)
                          .slice(0, 2)
                          .map((p) => p[0]?.toUpperCase() || '')
                          .join('') || '?';

                        return (
                          <div className="flex items-start gap-3">
                            <span
                              className="inline-flex items-center justify-center w-7 h-7 rounded-full text-[11px] font-semibold leading-none border shrink-0 overflow-hidden mt-0.5"
                              style={{
                                backgroundColor: 'var(--portal-accent-soft)',
                                borderColor: 'var(--portal-border)',
                                color: 'var(--portal-accent-text)',
                              }}
                            >
                              {leadUser.avatarUrl ? (
                                <img
                                  src={leadUser.avatarUrl}
                                  alt={leadUser.name}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                leadInitials
                              )}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2 min-w-0">
                                <span className="text-sm font-medium leading-snug dh-wrap-anywhere min-w-0" style={{ color: 'var(--portal-text)' }}>
                                  {leadUser.name}
                                </span>
                                <span
                                  className="inline-flex items-center h-6 px-2.5 text-xs font-medium rounded-full border shrink-0"
                                  style={{
                                    backgroundColor: 'var(--portal-accent-soft)',
                                    borderColor: 'var(--portal-border)',
                                    color: 'var(--portal-accent-text)',
                                  }}
                                >
                                  Lead
                                </span>
                              </div>
                              <div className="text-xs mt-0.5" style={{ color: 'var(--portal-text-muted)' }}>
                                {getPickerRoleLabel(leadUser)}
                              </div>
                            </div>
                          </div>
                        );
                      })()}

                      {(activeAssignment.assignedMemberIds || []).length === 0 ? (
                        <p className="text-xs pt-0.5" style={{ color: 'var(--portal-text-muted)' }}>
                          No team members yet.
                        </p>
                      ) : (
                        activeAssignment.assignedMemberIds.map((mId) => {
                          const mUser = users.find((u) => u.id === mId);
                          const memberName = mUser?.name || mId;
                          const memberRole = mUser ? getPickerRoleLabel(mUser) : 'Member';
                          const initials = memberName
                            .split(/\s+/)
                            .filter(Boolean)
                            .slice(0, 2)
                            .map((p) => p[0]?.toUpperCase() || '')
                            .join('') || '?';

                          return (
                            <div key={mId} className="flex items-start gap-3">
                              <span
                                className="inline-flex items-center justify-center w-7 h-7 rounded-full text-[11px] font-semibold leading-none border shrink-0 overflow-hidden mt-0.5"
                                style={{
                                  backgroundColor: 'var(--p-surface-subtle)',
                                  borderColor: 'var(--portal-border)',
                                  color: 'var(--portal-text-secondary)',
                                }}
                              >
                                {mUser?.avatarUrl ? (
                                  <img
                                    src={mUser.avatarUrl}
                                    alt={memberName}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  initials
                                )}
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="text-sm font-medium leading-snug dh-wrap-anywhere" style={{ color: 'var(--portal-text)' }}>
                                  {memberName}
                                </div>
                                <div className="text-xs mt-0.5 dh-wrap-anywhere" style={{ color: 'var(--portal-text-muted)' }}>
                                  {memberRole}
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </section>

                  {/* (b) KEY DELIVERABLES */}
                  <section
                    className="p-5 border"
                    style={{
                      backgroundColor: 'var(--portal-surface)',
                      borderColor: 'var(--portal-border)',
                      borderRadius: '12px',
                    }}
                  >
                    <h4
                      className="text-xs font-semibold uppercase tracking-wider mb-3"
                      style={{ color: 'var(--portal-text-muted)' }}
                    >
                      What will be delivered
                    </h4>
                    {(activeAssignment.sanitizedBrief.deliverables || []).length === 0 ? (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs" style={{ color: 'var(--portal-text-muted)' }}>
                          Nothing listed yet.
                        </p>
                        {PERMISSIONS.canCreateAssignment(currentTier) && (
                          <button
                            type="button"
                            onClick={() => openEditDialog('deliverables')}
                            className="text-xs font-medium hover:underline cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)] rounded"
                            style={{ color: 'var(--portal-accent-text)' }}
                          >
                            Add
                          </button>
                        )}
                      </div>
                    ) : (
                      <ul className="space-y-2.5">
                        {activeAssignment.sanitizedBrief.deliverables.map((del, i) => (
                          <li
                            key={i}
                            className="text-sm flex items-start gap-2.5 leading-relaxed"
                            style={{ color: 'var(--portal-text-secondary)' }}
                          >
                            <Check
                              className="w-[18px] h-[18px] mt-0.5 shrink-0"
                              style={{ color: 'var(--portal-accent-text)' }}
                            />
                            <span className="dh-wrap-anywhere min-w-0 flex-1">{del}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  {/* (c) CLIENT (Management only) */}
                  {isManagementView && canViewClientInfo && (() => {
                    const normalizedClientEmail = normalizeLegacyClientEmail(activeAssignment.clientEmail);
                    return (
                      <section
                        className="p-5 border"
                        style={{
                          backgroundColor: 'var(--portal-surface)',
                          borderColor: 'var(--portal-border)',
                          borderRadius: '12px',
                        }}
                      >
                        <h4
                          className="text-xs font-semibold uppercase tracking-wider mb-3"
                          style={{ color: 'var(--portal-text-muted)' }}
                        >
                          Client
                        </h4>
                        <dl className="space-y-2.5 text-xs">
                          <div className="flex items-start justify-between gap-3">
                            <dt style={{ color: 'var(--portal-text-muted)' }}>Client</dt>
                            <dd className="font-medium text-right break-words min-w-0" style={{ color: 'var(--portal-text)' }}>
                              {activeAssignment.clientName || '—'}
                            </dd>
                          </div>
                          <div className="flex items-start justify-between gap-3">
                            <dt style={{ color: 'var(--portal-text-muted)' }}>Company</dt>
                            <dd className="font-medium text-right break-words min-w-0" style={{ color: 'var(--portal-text)' }}>
                              {activeAssignment.clientCompany || '—'}
                            </dd>
                          </div>
                          {normalizedClientEmail && (
                            <div className="flex items-start justify-between gap-3">
                              <dt style={{ color: 'var(--portal-text-muted)' }}>Email</dt>
                              <dd className="flex items-center gap-1 min-w-0 justify-end">
                                <span className="font-medium break-all text-right" style={{ color: 'var(--portal-text)' }}>
                                  {normalizedClientEmail}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (typeof navigator !== 'undefined' && navigator.clipboard) {
                                      navigator.clipboard.writeText(normalizedClientEmail).catch(() => {});
                                    }
                                    setCopiedClientEmail(true);
                                    window.setTimeout(() => setCopiedClientEmail(false), 1400);
                                  }}
                                  title={copiedClientEmail ? 'Copied' : 'Copy email'}
                                  aria-label="Copy client email"
                                  className="inline-flex items-center justify-center w-8 h-8 rounded-[8px] shrink-0 cursor-pointer hover:bg-[var(--p-sidebar-pill-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                                  style={{ color: copiedClientEmail ? 'var(--portal-accent-text)' : 'var(--portal-text-muted)' }}
                                >
                                  {copiedClientEmail ? <Check className="w-[18px] h-[18px]" /> : <Copy className="w-[18px] h-[18px]" />}
                                </button>
                              </dd>
                            </div>
                          )}
                          <div className="flex items-start justify-between gap-3">
                            <dt style={{ color: 'var(--portal-text-muted)' }}>Budget</dt>
                            <dd className="font-medium tabular-nums text-right" style={{ color: 'var(--portal-text)' }}>
                              {typeof activeAssignment.totalBudget === 'number' && activeAssignment.totalBudget > 0
                                ? formatAssignmentBudget(
                                    activeAssignment.totalBudget,
                                    activeAssignment.totalBudgetCurrency
                                  )
                                : '—'}
                            </dd>
                          </div>
                        </dl>
                      </section>
                    );
                  })()}
                </div>

                {/* Left Bottom: Deliverable Submissions + Discussion (Discussion last on mobile) */}
                <div className="dh-assignment-detail__bottom space-y-6">
                  {/* Deliverable Submissions */}
                  <section
                    className="p-5 border space-y-3"
                    style={{
                      backgroundColor: 'var(--portal-surface)',
                      borderColor: 'var(--portal-border)',
                      borderRadius: '12px',
                    }}
                  >
                    <h4
                      className="text-xs font-semibold uppercase tracking-wider"
                      style={{ color: 'var(--portal-text-muted)' }}
                    >
                      Submitted work
                    </h4>

                    {activeAssignment.deliverables.length > 0 && (
                      <div className="space-y-2">
                        {activeAssignment.deliverables.map((del) => (
                          <div
                            key={del.id}
                            className="p-3.5 border flex items-center justify-between gap-3"
                            style={{
                              backgroundColor: 'var(--p-surface-subtle)',
                              borderColor: 'var(--portal-border)',
                              borderRadius: '8px',
                            }}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-semibold dh-wrap-anywhere" style={{ color: 'var(--portal-text)' }}>
                                {del.title}
                              </div>
                              <div className="text-xs dh-wrap-anywhere" style={{ color: 'var(--portal-text-muted)' }}>
                                Submitted by {del.submittedByUserName}{del.notes ? ` · ${del.notes}` : ''}
                              </div>
                            </div>
                            {del.linkUrl && (
                              safeUrl(del.linkUrl) ? (
                                <a
                                  href={safeUrl(del.linkUrl)!}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-xs hover:underline font-semibold shrink-0"
                                  style={{ color: 'var(--portal-accent-text)' }}
                                >
                                  Open link
                                </a>
                              ) : (
                                <span className="text-xs font-medium dh-wrap-anywhere" style={{ color: 'var(--portal-text-muted)' }}>
                                  {del.linkUrl}
                                </span>
                              )
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Submit Deliverable Form */}
                    <form
                      onSubmit={handleAddDeliverableSubmit}
                      className="space-y-2.5 p-4 border"
                      style={{
                        backgroundColor: 'var(--p-surface-subtle)',
                        borderColor: 'var(--portal-border)',
                        borderRadius: '12px',
                      }}
                    >
                      <div className="text-xs font-semibold" style={{ color: 'var(--portal-text)' }}>
                        Submit work
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={deliverableTitle}
                          onChange={(e) => setDeliverableTitle(e.target.value)}
                          placeholder="Work title (e.g. Homepage draft)"
                          required
                          className="dh-profile-dialog__input"
                          style={{ borderRadius: '8px' }}
                        />
                        <input
                          type="url"
                          value={deliverableLink}
                          onChange={(e) => setDeliverableLink(e.target.value)}
                          placeholder="Link (optional)"
                          className="dh-profile-dialog__input"
                          style={{ borderRadius: '8px' }}
                        />
                      </div>
                      <input
                        type="text"
                        value={deliverableNotes}
                        onChange={(e) => setDeliverableNotes(e.target.value)}
                        placeholder="Notes for review (optional)"
                        className="dh-profile-dialog__input"
                        style={{ borderRadius: '8px' }}
                      />
                      <button
                        type="submit"
                        disabled={isSubmittingDeliverable || !deliverableTitle.trim()}
                        className="dh-profile-dialog__btn dh-profile-dialog__btn--primary text-xs"
                        style={{ borderRadius: '8px' }}
                      >
                        {isSubmittingDeliverable ? 'Saving...' : 'Submit work'}
                      </button>
                    </form>
                  </section>

                  {/* Team Comment Thread (Discussion) */}
                  <section
                    className="p-5 border space-y-3"
                    style={{
                      backgroundColor: 'var(--portal-surface)',
                      borderColor: 'var(--portal-border)',
                      borderRadius: '12px',
                    }}
                  >
                    <h4
                      className="text-xs font-semibold uppercase tracking-wider"
                      style={{ color: 'var(--portal-text-muted)' }}
                    >
                      Discussion
                    </h4>

                    {activeAssignment.comments.length === 0 ? (
                      <p className="text-xs py-1" style={{ color: 'var(--portal-text-muted)' }}>
                        No messages yet.
                      </p>
                    ) : (
                      <div className="space-y-4 max-h-72 overflow-y-auto pr-1">
                        {activeAssignment.comments.map((c) => {
                          const initials = (c.userName || '')
                            .split(/\s+/)
                            .filter(Boolean)
                            .slice(0, 2)
                            .map((p) => p[0]?.toUpperCase() || '')
                            .join('') || '?';
                          const roleText = (c.userRole || '')
                            .replace(/_/g, ' ')
                            .replace(/\b\w/g, (ch) => ch.toUpperCase());

                          return (
                            <div key={c.id} className="flex items-start gap-3">
                              <span
                                className="inline-flex items-center justify-center w-7 h-7 rounded-full text-[11px] font-semibold leading-none border shrink-0 overflow-hidden mt-0.5"
                                style={{
                                  backgroundColor: 'var(--p-surface-subtle)',
                                  borderColor: 'var(--portal-border)',
                                  color: 'var(--portal-text-secondary)',
                                }}
                              >
                                {c.userAvatar ? (
                                  <img
                                    src={c.userAvatar}
                                    alt={c.userName}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  initials
                                )}
                              </span>

                              <div className="flex-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mb-1">
                                  <span className="text-xs font-semibold" style={{ color: 'var(--portal-text)' }}>
                                    {c.userName}
                                  </span>
                                  {roleText && (
                                    <span
                                      className="inline-flex items-center h-6 px-2.5 text-xs font-medium rounded-full border"
                                      style={{
                                        backgroundColor: 'var(--p-surface-subtle)',
                                        borderColor: 'var(--portal-border)',
                                        color: 'var(--portal-text-muted)',
                                      }}
                                    >
                                      {roleText}
                                    </span>
                                  )}
                                  <span className="text-xs tabular-nums" style={{ color: 'var(--portal-text-muted)' }}>
                                    {new Date(c.timestamp).toLocaleTimeString([], {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })}
                                  </span>
                                </div>
                                <p
                                  className="text-[15px] leading-6 break-words"
                                  style={{ color: 'var(--portal-text-secondary)' }}
                                >
                                  {c.text}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <form onSubmit={handleAddCommentSubmit} className="space-y-1.5 pt-1">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={commentText}
                          maxLength={1000}
                          disabled={isSendingComment}
                          onChange={(e) => {
                            setCommentText(e.target.value);
                            if (commentError) setCommentError(null);
                          }}
                          placeholder="Write a message..."
                          aria-label="Write a message"
                          className="dh-profile-dialog__input flex-1 min-w-0"
                          style={{ borderRadius: '8px' }}
                        />
                        <button
                          type="submit"
                          disabled={isSendingComment || !commentText.trim() || commentText.trim().length > 1000}
                          className="dh-profile-dialog__btn dh-profile-dialog__btn--primary shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
                          style={{ borderRadius: '8px' }}
                        >
                          {isSendingComment ? 'Sending...' : 'Send'}
                        </button>
                      </div>
                      {commentError && (
                        <p className="text-xs" role="alert" style={{ color: 'var(--portal-status-danger)' }}>
                          {commentError}
                        </p>
                      )}
                    </form>
                  </section>
                </div>

              </div>

            </div>
          )}

        </div>
      )}

      {/* Create Assignment Modal (CEO / Manager) */}
      <PortalModal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        labelledBy="create-assignment-modal-title"
        maxWidthClassName="max-w-2xl"
        panelClassName="p-6 sm:p-8 max-h-[90vh] overflow-y-auto"
      >
        <h3
          id="create-assignment-modal-title"
          className="font-display font-extrabold text-xl text-[var(--text-heading)] mb-1"
        >
          New assignment
        </h3>
            <p className="text-xs text-[var(--text-body)] mb-5">
              Fill in the project details and choose who is on the team.
            </p>

            <form onSubmit={handleCreateAssignmentSubmit} noValidate className="space-y-4">
              <div>
                <label htmlFor="create-asgn-title" className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Project title <span style={{ color: 'var(--portal-status-danger)' }}>*</span>
                </label>
                <input
                  id="create-asgn-title"
                  type="text"
                  value={newTitle}
                  onChange={(e) => {
                    setNewTitle(e.target.value);
                    if (createErrors.title) setCreateErrors((p) => ({ ...p, title: undefined }));
                  }}
                  placeholder="e.g. Company website redesign"
                  className={`w-full bg-[var(--bg-page)] border rounded-xl px-3.5 py-2.5 text-xs text-[var(--text-heading)] focus:border-[var(--brand-teal)] focus:outline-none ${
                    createErrors.title ? 'border-[var(--p-status-danger)]' : 'border-[var(--border-subtle)]'
                  }`}
                />
                {createErrors.title && (
                  <p className="mt-1 text-xs" style={{ color: 'var(--portal-status-danger)' }}>
                    {createErrors.title}
                  </p>
                )}
              </div>

              {/* Client Info (Confidential) */}
              <div className="p-4 rounded-2xl bg-[var(--p-info-soft)] border border-[var(--p-info-border)] space-y-3">
                <div className="text-[11px] font-bold text-[var(--p-info)]">
                  Client details (CEO & Manager only)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="create-asgn-client-name" className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                      Client name
                    </label>
                    <input
                      id="create-asgn-client-name"
                      type="text"
                      value={newClientName}
                      onChange={(e) => setNewClientName(e.target.value)}
                      placeholder="Client name"
                      className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-heading)] focus:border-[var(--brand-teal)] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="create-asgn-client-company" className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                      Client company
                    </label>
                    <input
                      id="create-asgn-client-company"
                      type="text"
                      value={newClientCompany}
                      onChange={(e) => setNewClientCompany(e.target.value)}
                      placeholder="Company name"
                      className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-heading)] focus:border-[var(--brand-teal)] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="create-asgn-client-email" className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                      Client email
                    </label>
                    <input
                      id="create-asgn-client-email"
                      type="email"
                      value={newClientEmail}
                      onChange={(e) => {
                        setNewClientEmail(e.target.value);
                        if (createErrors.clientEmail) setCreateErrors((p) => ({ ...p, clientEmail: undefined }));
                      }}
                      placeholder="name@company.com"
                      className={`w-full bg-[var(--bg-surface)] border rounded-xl px-3 py-2 text-xs text-[var(--text-heading)] focus:border-[var(--brand-teal)] focus:outline-none ${
                        createErrors.clientEmail ? 'border-[var(--p-status-danger)]' : 'border-[var(--border-subtle)]'
                      }`}
                    />
                    {createErrors.clientEmail && (
                      <p className="mt-1 text-xs" style={{ color: 'var(--portal-status-danger)' }}>
                        {createErrors.clientEmail}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="create-asgn-budget" className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                      Budget
                    </label>
                    <div className="flex items-center gap-2">
                      <select
                        id="create-asgn-currency"
                        aria-label="Budget currency"
                        value={newTotalBudgetCurrency}
                        onChange={(e) => {
                          setNewTotalBudgetCurrency(e.target.value);
                          if (createErrors.totalBudget) setCreateErrors((p) => ({ ...p, totalBudget: undefined }));
                        }}
                        className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-2.5 py-2 text-xs text-[var(--text-heading)] focus:border-[var(--brand-teal)] focus:outline-none shrink-0 cursor-pointer"
                      >
                        {ASSIGNMENT_CURRENCY_OPTIONS.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                      <input
                        id="create-asgn-budget"
                        type="text"
                        inputMode="decimal"
                        value={newTotalBudget}
                        onChange={(e) => {
                          setNewTotalBudget(e.target.value);
                          if (createErrors.totalBudget) setCreateErrors((p) => ({ ...p, totalBudget: undefined }));
                        }}
                        placeholder="Optional"
                        className={`flex-1 min-w-0 bg-[var(--bg-surface)] border rounded-xl px-3 py-2 text-xs text-[var(--text-heading)] focus:border-[var(--brand-teal)] focus:outline-none ${
                          createErrors.totalBudget ? 'border-[var(--p-status-danger)]' : 'border-[var(--border-subtle)]'
                        }`}
                      />
                    </div>
                    {createErrors.totalBudget && (
                      <p className="mt-1 text-xs" style={{ color: 'var(--portal-status-danger)' }}>
                        {createErrors.totalBudget}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="create-asgn-squad" className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                    Department <span style={{ color: 'var(--portal-status-danger)' }}>*</span>
                  </label>
                  <select
                    id="create-asgn-squad"
                    value={newSquad}
                    onChange={(e) => {
                      setNewSquad(e.target.value as GroupId);
                      if (createErrors.squad) setCreateErrors((p) => ({ ...p, squad: undefined }));
                    }}
                    className={`w-full bg-[var(--bg-page)] border rounded-xl px-3.5 py-2.5 text-xs text-[var(--text-heading)] focus:border-[var(--brand-teal)] focus:outline-none ${
                      createErrors.squad ? 'border-[var(--p-status-danger)]' : 'border-[var(--border-subtle)]'
                    }`}
                  >
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>{g.name}</option>
                    ))}
                  </select>
                  {createErrors.squad && (
                    <p className="mt-1 text-xs" style={{ color: 'var(--portal-status-danger)' }}>
                      {createErrors.squad}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="create-asgn-lead" className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                    Team lead <span className="text-[10px] font-normal lowercase text-[var(--text-muted)]">(optional)</span>
                  </label>
                  <select
                    id="create-asgn-lead"
                    value={newLeaderId}
                    onChange={(e) => {
                      const nextLeadId = e.target.value;
                      setNewLeaderId(nextLeadId);
                      if (nextLeadId) {
                        setSelectedMembers((prev) => prev.filter((id) => id !== nextLeadId));
                      }
                    }}
                    className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl px-3.5 py-2.5 text-xs text-[var(--text-heading)] focus:border-[var(--brand-teal)] focus:outline-none"
                  >
                    <option value="">No team lead (manage directly)</option>
                    {squadLeaders.map((ldr) => (
                      <option key={ldr.id} value={ldr.id}>{ldr.name} ({ldr.title})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="create-asgn-deadline" className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Deadline <span style={{ color: 'var(--portal-status-danger)' }}>*</span>
                </label>
                <input
                  id="create-asgn-deadline"
                  type="date"
                  min={todayIso}
                  value={newDeadline}
                  onChange={(e) => {
                    setNewDeadline(e.target.value);
                    if (createErrors.deadline) setCreateErrors((p) => ({ ...p, deadline: undefined }));
                  }}
                  className={`w-full bg-[var(--bg-page)] border rounded-xl px-3.5 py-2.5 text-xs text-[var(--text-heading)] focus:border-[var(--brand-teal)] focus:outline-none ${
                    createErrors.deadline ? 'border-[var(--p-status-danger)]' : 'border-[var(--border-subtle)]'
                  }`}
                />
                {createErrors.deadline && (
                  <p className="mt-1 text-xs" style={{ color: 'var(--portal-status-danger)' }}>
                    {createErrors.deadline}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="create-assignment-team-picker"
                  className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1"
                >
                  Team members
                </label>
                <AssignmentTeamPicker
                  id="create-assignment-team-picker"
                  users={users}
                  value={selectedMembers}
                  onChange={setSelectedMembers}
                  excludeUserId={newLeaderId}
                  squadFilter={newSquad}
                />
              </div>

              <div>
                <label htmlFor="create-asgn-scope" className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Project details <span style={{ color: 'var(--portal-status-danger)' }}>*</span>
                </label>
                <textarea
                  id="create-asgn-scope"
                  value={newScope}
                  onChange={(e) => {
                    setNewScope(e.target.value);
                    if (createErrors.scope) setCreateErrors((p) => ({ ...p, scope: undefined }));
                  }}
                  placeholder="Describe what the team needs to build or deliver."
                  rows={3}
                  className={`w-full bg-[var(--bg-page)] border rounded-xl p-3 text-xs text-[var(--text-heading)] focus:border-[var(--brand-teal)] focus:outline-none ${
                    createErrors.scope ? 'border-[var(--p-status-danger)]' : 'border-[var(--border-subtle)]'
                  }`}
                />
                {createErrors.scope && (
                  <p className="mt-1 text-xs" style={{ color: 'var(--portal-status-danger)' }}>
                    {createErrors.scope}
                  </p>
                )}
              </div>

              <div className="p-3.5 border rounded-2xl" style={{ borderColor: 'var(--portal-border)', backgroundColor: 'var(--portal-surface)' }}>
                <DeliverablesBuilder
                  items={newDeliverables}
                  onChangeItems={(next) => {
                    setNewDeliverables(next);
                    if (createErrors.deliverables) {
                      setCreateErrors((p) => ({ ...p, deliverables: undefined }));
                    }
                  }}
                  squadId={newSquad}
                  error={createErrors.deliverables}
                  idPrefix="create-deliverables"
                />
              </div>

              <div className="p-3.5 border rounded-2xl" style={{ borderColor: 'var(--portal-border)', backgroundColor: 'var(--portal-surface)' }}>
                <ChecklistBuilder
                  steps={newChecklistSteps}
                  onChangeSteps={setNewChecklistSteps}
                  idPrefix="create-assignment"
                />
              </div>

              <div className="flex items-center justify-end space-x-3 pt-4 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingAssignment}
                  className="px-6 py-2.5 rounded-xl bg-[var(--portal-accent)] hover:bg-[var(--p-accent-hover)] text-[var(--portal-accent-contrast)] text-xs font-bold shadow-md transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isCreatingAssignment ? 'Saving...' : 'Create assignment'}
                </button>
              </div>
            </form>
      </PortalModal>

      <EditAssignmentModal
        open={editModalOpen}
        assignment={activeRawAssignment || null}
        groups={groups}
        users={users}
        canEditClientInfo={canViewClientInfo}
        initialSection={editModalSection}
        onClose={() => setEditModalOpen(false)}
        onSave={editAssignment}
        onErrorToast={(msg) => showToast(msg, 'error')}
        onSuccessToast={(msg) => showToast(msg, 'success')}
      />

    </div>
  );
};
