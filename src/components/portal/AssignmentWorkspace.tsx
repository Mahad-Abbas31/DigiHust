import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, Copy, Loader2, MoreHorizontal, Pencil, Shield, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Assignment, PipelineStage, GroupId, SubTask, User } from '../../types';
import { PERMISSIONS, sanitizeAssignmentForUser } from '../../lib/permissions';
import { safeUrl } from '../../lib/safeUrl';
import {
  getChecklistProgress,
  formatChecklistCompletionMeta,
} from '../../lib/checklistProgress';
import { getPickerRoleLabel } from '../../lib/assignmentEditHelpers';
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
import { PageHeader, EmptyState, PortalModal, PortalProgressBar } from './ui';
import { ChecklistBuilder } from './ChecklistBuilder';
import { AssignmentTeamPicker } from './AssignmentTeamPicker';
import { EditAssignmentModal, type EditAssignmentFocusSection } from './EditAssignmentModal';
import { AssignmentSelectorCard } from './AssignmentSelectorCard';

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
  const [newTotalBudget, setNewTotalBudget] = useState<number>(3500);
  const [newChecklistSteps, setNewChecklistSteps] = useState<SubTask[]>([]);
  const [isSavingChecklistOrder, setIsSavingChecklistOrder] = useState(false);
  const [savingStepIds, setSavingStepIds] = useState<Set<string>>(() => new Set());
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editModalSection, setEditModalSection] = useState<EditAssignmentFocusSection>('basics');
  const [roleFilter, setRoleFilter] = useState<AssigneeRoleFilter>('all');
  const [assignedPersonId, setAssignedPersonId] = useState<string>('');
  const [overflowMenuOpen, setOverflowMenuOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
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

  const handleCreateAssignmentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const leader = newLeaderId ? users.find(u => u.id === newLeaderId) : null;

    const res = await createAssignment({
      projectId: `proj-${Date.now()}`,
      clientName: newClientName || 'Private Client',
      clientEmail: newClientEmail || 'client@domain.com',
      clientCompany: newClientCompany || 'Enterprise Client',
      totalBudget: newTotalBudget,
      assignedLeaderId: newLeaderId || '',
      assignedLeaderName: leader ? leader.name : 'Direct Management',
      assignedMemberIds: selectedMembers,
      squad: newSquad,
      status: 'assigned',
      sanitizedBrief: {
        title: newTitle,
        scope: newScope || 'Execute sprint milestones according to design tokens and architecture specifications.',
        deliverables: ['Core Implementation', 'Staging QA Review', 'Final Handover Documentation'],
        deadline: newDeadline || '2026-09-30',
        referenceFiles: ['Architecture_Brief.pdf', 'Design_Tokens.md']
      },
      subTasks: newChecklistSteps,
      createdBy: currentUser.name
    });

    if (!res.ok) {
      showToast("Couldn't save. Your change was not kept. Try again.", 'error');
      return;
    }

    setNewTitle('');
    setNewClientName('');
    setNewClientEmail('');
    setNewClientCompany('');
    setNewScope('');
    setSelectedMembers([]);
    setNewChecklistSteps([]);
    setCreateModalOpen(false);
  };

  const handleDetailChecklistChange = async (nextSteps: SubTask[]) => {
    if (!activeAssignment) return;
    setIsSavingChecklistOrder(true);
    try {
      const res = await updateAssignmentSubTasks(activeAssignment.id, () => nextSteps);
      if (!res.ok) {
        showToast("Couldn't save. Your change was not kept. Try again.", 'error');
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
            ? 'This action is not enabled on the server yet. Please tell an admin.'
            : "Couldn't save. Your change was not kept. Try again.",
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
        showToast("Couldn't save. Your change was not kept. Try again.", 'error');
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
          ? 'This action is not enabled on the server yet. Please tell an admin.'
          : "Couldn't save. Your change was not kept. Try again.";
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
        title="Project Assignments & Briefs"
        description={
          isManagementView
            ? 'Executive project scope, client contract parameters, and squad team assignments.'
            : 'Your assigned work: briefs, checklist steps and discussion.'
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
              Create New Assignment
            </button>
          ) : undefined
        }
      />

      {/* Main Workspace Layout */}
      {visibleAssignments.length === 0 ? (
        <EmptyState
          title="No Active Assignments"
          description="You do not currently have any active project assignments allocated to your account."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

          {/* Left Column: Assignment Selector Cards */}
          <div className="lg:col-span-4 space-y-3">
            {isManagementView && (
              <div className="space-y-2.5">
                <div className="flex justify-start">
                  <SegmentedPillFilter
                    options={ASSIGNEE_FILTER_OPTIONS}
                    value={roleFilter}
                    onChange={(next) => setRoleFilter(next as AssigneeRoleFilter)}
                    ariaLabel="Filter assignments by team role"
                  />
                </div>

                <div className="flex items-center gap-2">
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
                    className="flex-1 min-w-0 px-3 py-1.5 text-xs font-medium border cursor-pointer focus:outline-none"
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
              Active Projects ({filteredAssignments.length})
            </div>

            {filteredAssignments.length === 0 ? (
              <EmptyState
                title="No matching assignments"
                description="Try clearing the role or person filter to see all active assignments."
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
            <div className="lg:col-span-8 space-y-6">
              {(() => {
                const detailProgress = getChecklistProgress(activeAssignment);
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
                        borderRadius: '14px',
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="inline-flex items-center px-2.5 py-0.5 text-xs font-medium border rounded-full"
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
                              className="inline-flex items-center px-2.5 py-0.5 text-xs font-medium border rounded-full"
                              style={{
                                backgroundColor: 'var(--p-surface-subtle)',
                                borderColor: 'var(--portal-border)',
                                color: 'var(--portal-text-muted)',
                              }}
                            >
                              {squadLabel}
                            </span>
                          )}
                        </div>

                        {PERMISSIONS.canCreateAssignment(currentTier) && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditDialog('basics')}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 border text-xs font-medium cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                              style={{
                                borderRadius: 'var(--portal-radius-sm)',
                                borderColor: 'var(--portal-border)',
                                color: 'var(--portal-text)',
                              }}
                            >
                              <Pencil className="w-3.5 h-3.5" />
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
                                  borderRadius: 'var(--portal-radius-sm)',
                                  borderColor: 'var(--portal-border)',
                                  color: 'var(--portal-text-secondary)',
                                }}
                              >
                                <MoreHorizontal className="w-4 h-4" />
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
                                          `Permanently delete assignment #${activeAssignment.id} (${activeAssignment.sanitizedBrief.title}) from the database?`
                                        )
                                      ) {
                                        deleteAssignment(activeAssignment.id);
                                      }
                                    }}
                                    className="dh-portal-overflow-item"
                                    style={{ color: 'var(--portal-status-danger)' }}
                                  >
                                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                                    <span>Delete assignment</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      <h2
                        className="font-semibold text-2xl sm:text-[28px] leading-tight line-clamp-2 break-words"
                        style={{ color: 'var(--portal-text)' }}
                      >
                        {activeAssignment.sanitizedBrief.title}
                      </h2>

                      <div
                        className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs"
                        style={{ color: 'var(--portal-text-muted)' }}
                      >
                        <div className="inline-flex items-center gap-1.5 min-w-0">
                          <span className="font-mono truncate max-w-[180px]">{activeAssignment.id}</span>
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
                            className="p-1 rounded cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                            style={{ color: isCopied ? 'var(--portal-accent-text)' : 'var(--portal-text-muted)' }}
                          >
                            {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>

                        <div className="inline-flex items-center gap-1.5">
                          {dueMeta.isOverdue && (
                            <span
                              className="px-1.5 py-0.5 text-[10px] font-semibold rounded-full border"
                              style={{
                                backgroundColor: 'var(--p-surface-subtle)',
                                borderColor: 'var(--portal-border)',
                                color: 'var(--portal-status-danger)',
                              }}
                            >
                              Overdue
                            </span>
                          )}
                          <span
                            style={{
                              color: dueMeta.isOverdue
                                ? 'var(--portal-status-danger)'
                                : 'var(--portal-text-muted)',
                            }}
                          >
                            {dueMeta.label}
                          </span>
                        </div>

                        {memberUsers.length > 0 && (
                          <div className="inline-flex items-center -space-x-1.5">
                            {visibleAvatars.map((m) => {
                              const initials = m.name
                                .split(/\s+/)
                                .filter(Boolean)
                                .slice(0, 2)
                                .map((p) => p[0]?.toUpperCase() || '')
                                .join('') || '?';
                              return (
                                <span
                                  key={m.id}
                                  title={m.name}
                                  className="inline-flex items-center justify-center w-5 h-5 rounded-full text-[9px] font-semibold border shrink-0 overflow-hidden"
                                  style={{
                                    backgroundColor: 'var(--p-surface-subtle)',
                                    borderColor: 'var(--portal-surface)',
                                    color: 'var(--portal-text-secondary)',
                                  }}
                                >
                                  {m.avatarUrl ? (
                                    <img src={m.avatarUrl} alt={m.name} className="w-full h-full object-cover" />
                                  ) : (
                                    initials
                                  )}
                                </span>
                              );
                            })}
                            {extraAvatars > 0 && (
                              <span
                                className="inline-flex items-center justify-center h-5 px-1.5 rounded-full text-[9px] font-semibold border"
                                style={{
                                  backgroundColor: 'var(--p-surface-subtle)',
                                  borderColor: 'var(--portal-border)',
                                  color: 'var(--portal-text-secondary)',
                                }}
                              >
                                +{extraAvatars}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* 2. PROGRESS SUMMARY */}
                    <div
                      className="p-5 border"
                      style={{
                        backgroundColor: 'var(--portal-surface)',
                        borderColor: 'var(--portal-border)',
                        borderRadius: '14px',
                      }}
                    >
                      {detailProgress.total === 0 ? (
                        <p className="text-xs" style={{ color: 'var(--portal-text-muted)' }}>
                          No checklist yet
                        </p>
                      ) : (
                        <div className="space-y-3">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <div className="flex flex-wrap items-baseline gap-2.5">
                              <span
                                className="text-2xl font-semibold tabular-nums"
                                style={{ color: 'var(--portal-text)' }}
                              >
                                {detailProgress.percent}%
                              </span>
                              <span className="text-xs" style={{ color: 'var(--portal-text-muted)' }}>
                                {detailProgress.done} of {detailProgress.total} {detailProgress.total === 1 ? 'step' : 'steps'} done
                              </span>
                            </div>
                            {detailProgress.done === detailProgress.total && (
                              <span
                                className="text-xs font-medium"
                                style={{ color: 'var(--portal-accent-text)' }}
                              >
                                All steps are done.
                              </span>
                            )}
                          </div>
                          <PortalProgressBar
                            value={detailProgress.percent}
                            size="lg"
                            label={`${activeAssignment.sanitizedBrief.title} checklist completion`}
                          />
                        </div>
                      )}
                    </div>
                  </>
                );
              })()}

              {/* Sanitized Project Brief Card */}
              <div
                className="border p-6"
                style={{
                  backgroundColor: 'var(--portal-surface)',
                  borderColor: 'var(--portal-border)',
                  borderRadius: 'var(--portal-radius-md)',
                }}
              >

                {/* Scope & Deliverables */}
                <div className="space-y-4 mb-6">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                      Scope of Work
                    </h4>
                    <p className="text-xs sm:text-sm text-[var(--text-body)] leading-relaxed bg-[var(--bg-page)] p-4 rounded-2xl border border-[var(--border-subtle)]">
                      {activeAssignment.sanitizedBrief.scope}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                        Key Deliverables
                      </h4>
                      <ul className="space-y-1.5">
                        {activeAssignment.sanitizedBrief.deliverables.map((del, i) => (
                          <li key={i} className="text-xs text-[var(--text-body)] flex items-center gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-[var(--brand-teal)] flex-shrink-0" />
                            <span>{del}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                          Assigned Squad Team
                        </h4>
                        {PERMISSIONS.canCreateAssignment(currentTier) && (
                          <button
                            type="button"
                            onClick={() => openEditDialog('team')}
                            className="text-xs font-medium hover:underline cursor-pointer"
                            style={{ color: 'var(--portal-accent-text)' }}
                          >
                            Edit team
                          </button>
                        )}
                      </div>

                      <div className="space-y-2 text-xs">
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
                              <div className="flex items-center gap-2">
                                <span
                                  aria-hidden="true"
                                  className="inline-flex items-center justify-center w-6 h-6 rounded-full border shrink-0"
                                  style={{
                                    backgroundColor: 'var(--p-surface-subtle)',
                                    borderColor: 'var(--portal-border)',
                                    color: 'var(--portal-text-secondary)',
                                  }}
                                >
                                  <Shield className="w-3.5 h-3.5" />
                                </span>
                                <span className="font-semibold" style={{ color: 'var(--portal-text)' }}>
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
                            <div className="flex items-center gap-2">
                              <span
                                className="inline-flex items-center justify-center w-6 h-6 rounded-full text-[10px] font-semibold border shrink-0 overflow-hidden"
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
                              <span className="font-semibold truncate" style={{ color: 'var(--portal-text)' }}>
                                {leadUser.name}
                              </span>
                              <span className="shrink-0" style={{ color: 'var(--portal-text-muted)' }}>
                                · {getPickerRoleLabel(leadUser)}
                              </span>
                            </div>
                          );
                        })()}

                        {(activeAssignment.assignedMemberIds || []).length === 0 ? (
                          <p className="pl-8 text-xs" style={{ color: 'var(--portal-text-muted)' }}>
                            No team members yet.
                          </p>
                        ) : (
                          <div className="space-y-1.5 pl-2">
                            {activeAssignment.assignedMemberIds.map((mId) => {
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
                                <div key={mId} className="flex items-center gap-2">
                                  <span
                                    className="inline-flex items-center justify-center w-6 h-6 rounded-full text-[10px] font-semibold border shrink-0 overflow-hidden"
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
                                  <span className="font-medium truncate" style={{ color: 'var(--portal-text)' }}>
                                    {memberName}
                                  </span>
                                  <span className="shrink-0" style={{ color: 'var(--portal-text-muted)' }}>
                                    · {memberRole}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Checklist & Progress */}
                <div className="mt-6 pt-6 border-t border-[var(--border-subtle)] space-y-3">
                  {(() => {
                    const detailProgress = getChecklistProgress(activeAssignment);
                    const allDone =
                      detailProgress.total > 0 && detailProgress.done === detailProgress.total;

                    return (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h4
                            className="text-xs font-bold uppercase tracking-wider"
                            style={{ color: 'var(--portal-text-muted)' }}
                          >
                            Checklist
                          </h4>
                          <span
                            className="text-xs font-mono"
                            style={{ color: 'var(--portal-accent-text)' }}
                          >
                            {detailProgress.done} of {detailProgress.total} done · {detailProgress.percent}%
                          </span>
                        </div>

                        {detailProgress.total > 0 && (
                          <PortalProgressBar
                            value={detailProgress.percent}
                            label={`${activeAssignment.sanitizedBrief.title} checklist completion`}
                          />
                        )}

                        {allDone && (
                          <div
                            className="px-3 py-2 border text-xs font-medium"
                            style={{
                              backgroundColor: 'var(--p-surface-subtle)',
                              borderColor: 'var(--portal-border)',
                              borderRadius: 'var(--portal-radius-sm)',
                              color: 'var(--portal-text-secondary)',
                            }}
                          >
                            All steps are done.
                          </div>
                        )}
                      </>
                    );
                  })()}

                  {canManageSubtasks ? (
                    <ChecklistBuilder
                      steps={activeAssignment.subTasks}
                      onChangeSteps={handleDetailChecklistChange}
                      disabled={isSavingChecklistOrder}
                      showHeader={false}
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
                            className="mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            style={{
                              backgroundColor: isDone ? 'var(--portal-accent)' : 'var(--portal-input-bg)',
                              borderColor: isDone ? 'var(--portal-accent)' : 'var(--portal-border-strong)',
                              color: 'var(--portal-accent-contrast)',
                            }}
                          >
                            {isSaving ? (
                              <Loader2
                                className="w-3 h-3 animate-spin"
                                style={{ color: isDone ? 'var(--portal-accent-contrast)' : 'var(--portal-text-muted)' }}
                              />
                            ) : (
                              isDone && <Check className="w-3 h-3" strokeWidth={3} />
                            )}
                          </button>
                        );
                      }}
                      renderMeta={(st) => {
                        const metaText = formatChecklistCompletionMeta(st);
                        if (!metaText) return null;
                        return (
                          <p className="text-[11px] mt-0.5" style={{ color: 'var(--portal-text-muted)' }}>
                            {metaText}
                          </p>
                        );
                      }}
                    />
                  ) : (
                    <div className="space-y-2">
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
                              className="w-full text-left p-3 border flex items-start gap-2.5 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                              style={{
                                backgroundColor: isDone ? 'var(--p-surface-subtle)' : 'var(--portal-surface)',
                                borderColor: isDone ? 'var(--portal-border)' : 'var(--portal-border)',
                                borderRadius: 'var(--portal-radius-sm)',
                              }}
                            >
                              <span
                                aria-hidden="true"
                                className="mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0"
                                style={{
                                  backgroundColor: isDone ? 'var(--portal-accent)' : 'var(--portal-input-bg)',
                                  borderColor: isDone ? 'var(--portal-accent)' : 'var(--portal-border-strong)',
                                  color: 'var(--portal-accent-contrast)',
                                }}
                              >
                                {isSaving ? (
                                  <Loader2
                                    className="w-3 h-3 animate-spin"
                                    style={{ color: isDone ? 'var(--portal-accent-contrast)' : 'var(--portal-text-muted)' }}
                                  />
                                ) : (
                                  isDone && <Check className="w-3 h-3" strokeWidth={3} />
                                )}
                              </span>

                              <div className="min-w-0 flex-1">
                                <div
                                  className={`text-xs font-medium break-words ${
                                    isDone ? 'line-through opacity-70' : ''
                                  }`}
                                  style={{ color: isDone ? 'var(--portal-text-muted)' : 'var(--portal-text)' }}
                                >
                                  {st.title}
                                </div>
                                {metaText && (
                                  <div className="text-[11px] mt-0.5" style={{ color: 'var(--portal-text-muted)' }}>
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
                </div>

                {/* Deliverable Submissions */}
                <div className="mt-6 pt-6 border-t border-[var(--border-subtle)]">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-3">
                    Deliverables & Staging Links
                  </h4>

                  <div className="space-y-2 mb-4">
                    {activeAssignment.deliverables.map((del) => (
                      <div key={del.id} className="p-3.5 rounded-2xl bg-[var(--bg-page)] border border-[var(--border-subtle)] flex items-center justify-between">
                        <div>
                          <div className="text-xs font-bold text-[var(--text-heading)]">{del.title}</div>
                          <div className="text-[10px] text-[var(--text-muted)]">
                            Submitted by {del.submittedByUserName} · {del.notes}
                          </div>
                        </div>
                        {del.linkUrl && (
                          safeUrl(del.linkUrl) ? (
                            <a
                              href={safeUrl(del.linkUrl)!}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs text-[var(--brand-teal)] hover:underline font-bold"
                            >
                              Open Staging
                            </a>
                          ) : (
                            <span className="text-xs text-[var(--text-muted)] font-bold break-all">{del.linkUrl}</span>
                          )
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Submit Deliverable Form */}
                  <form onSubmit={handleAddDeliverableSubmit} className="space-y-2 bg-[var(--bg-page)] p-3.5 rounded-2xl border border-[var(--border-subtle)]">
                    <div className="text-[11px] font-bold text-[var(--text-heading)]">Submit Sprint Deliverable</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={deliverableTitle}
                        onChange={(e) => setDeliverableTitle(e.target.value)}
                        placeholder="Deliverable Title (e.g. Next.js Staging v1.2)"
                        required
                        className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-heading)] focus:border-[var(--brand-teal)] focus:outline-none"
                      />
                      <input
                        type="url"
                        value={deliverableLink}
                        onChange={(e) => setDeliverableLink(e.target.value)}
                        placeholder="Staging URL or GitHub PR Link"
                        className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-heading)] focus:border-[var(--brand-teal)] focus:outline-none"
                      />
                    </div>
                    <input
                      type="text"
                      value={deliverableNotes}
                      onChange={(e) => setDeliverableNotes(e.target.value)}
                      placeholder="Notes for Leader / QA verification..."
                      className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-heading)] focus:border-[var(--brand-teal)] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={isSubmittingDeliverable || !deliverableTitle.trim()}
                      className="px-4 py-2 rounded-xl bg-[var(--brand-teal)] hover:bg-[var(--brand-teal-hover)] text-white text-xs font-bold shadow cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isSubmittingDeliverable ? 'Uploading...' : 'Upload Deliverable for QA'}
                    </button>
                  </form>
                </div>

                {/* Team Comment Thread */}
                <div className="mt-6 pt-6 border-t border-[var(--border-subtle)]">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-3">
                    Squad Discussion
                  </h4>

                  <div className="space-y-3 mb-4 max-h-60 overflow-y-auto">
                    {activeAssignment.comments.map((c) => (
                      <div key={c.id} className="flex items-start space-x-3 p-3 rounded-2xl bg-[var(--bg-page)] border border-[var(--border-subtle)]">
                        <img src={c.userAvatar} alt={c.userName} className="w-7 h-7 rounded-full object-cover" />
                        <div className="flex-1 text-xs">
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-bold text-[var(--text-heading)]">{c.userName}</span>
                            <span className="text-[10px] text-[var(--text-muted)]">
                              {new Date(c.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <p className="text-[var(--text-body)] leading-relaxed">{c.text}</p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <form onSubmit={handleAddCommentSubmit} className="space-y-1.5">
                    <div className="flex items-center space-x-2">
                      <input
                        type="text"
                        value={commentText}
                        maxLength={1000}
                        disabled={isSendingComment}
                        onChange={(e) => {
                          setCommentText(e.target.value);
                          if (commentError) setCommentError(null);
                        }}
                        placeholder="Write a message to your squad..."
                        className="flex-1 bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl px-3.5 py-2.5 text-xs text-[var(--text-heading)] focus:border-[var(--brand-teal)] focus:outline-none disabled:opacity-60"
                      />
                      <button
                        type="submit"
                        disabled={isSendingComment || !commentText.trim() || commentText.trim().length > 1000}
                        className="px-4 py-2.5 rounded-xl bg-[var(--brand-teal)] hover:bg-[var(--brand-teal-hover)] text-white text-xs font-bold shadow cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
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
          Create New Project Assignment
        </h3>
            <p className="text-xs text-[var(--text-body)] mb-5">
              Assign responsible Squad Leader and specific domain specialists. A sanitized brief will be automatically dispatched to assigned members.
            </p>

            <form onSubmit={handleCreateAssignmentSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Project Title
                </label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. High-Speed UK Real Estate Web Platform"
                  required
                  className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl px-3.5 py-2.5 text-xs text-[var(--text-heading)] focus:border-[var(--brand-teal)] focus:outline-none"
                />
              </div>

              {/* Client Info (Confidential) */}
              <div className="p-4 rounded-2xl bg-purple-500/5 border border-purple-500/20 space-y-3">
                <div className="text-[11px] font-bold text-purple-400">
                  Confidential Client Record (CEO & Manager only)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={newClientName}
                    onChange={(e) => setNewClientName(e.target.value)}
                    placeholder="Client Contact Name"
                    className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-heading)] focus:border-[var(--brand-teal)] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={newClientCompany}
                    onChange={(e) => setNewClientCompany(e.target.value)}
                    placeholder="Client Company"
                    className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-heading)] focus:border-[var(--brand-teal)] focus:outline-none"
                  />
                  <input
                    type="number"
                    value={newTotalBudget}
                    onChange={(e) => setNewTotalBudget(Number(e.target.value))}
                    placeholder="Total Budget ($)"
                    className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-heading)] focus:border-[var(--brand-teal)] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                    Select Squad Department
                  </label>
                  <select
                    value={newSquad}
                    onChange={(e) => setNewSquad(e.target.value as GroupId)}
                    className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl px-3.5 py-2.5 text-xs text-[var(--text-heading)] focus:border-[var(--brand-teal)] focus:outline-none"
                  >
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>{g.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                    Assign Squad Leader <span className="text-[10px] font-normal lowercase text-[var(--text-muted)]">(optional)</span>
                  </label>
                  <select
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
                    <option value="">Direct Assignment / No Squad Leader (Optional)</option>
                    {squadLeaders.map((ldr) => (
                      <option key={ldr.id} value={ldr.id}>{ldr.name} ({ldr.title})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="create-assignment-team-picker"
                  className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1"
                >
                  Assign Team Members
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
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Sanitized Scope of Work (Visible to Team)
                </label>
                <textarea
                  value={newScope}
                  onChange={(e) => setNewScope(e.target.value)}
                  placeholder="Detail exact technical requirements, design guidelines, and deliverable format..."
                  rows={3}
                  className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl p-3 text-xs text-[var(--text-heading)] focus:border-[var(--brand-teal)] focus:outline-none"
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
                  className="px-6 py-2.5 rounded-xl bg-[var(--brand-teal)] hover:bg-[var(--brand-teal-hover)] text-white text-xs font-bold shadow-md transition-all cursor-pointer"
                >
                  Dispatch Assignment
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
