import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Layers, Search, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Assignment, PipelineStage, User } from '../../types';
import { getChecklistProgress, ChecklistProgress } from '../../lib/checklistProgress';
import {
  ASSIGNEE_FILTER_OPTIONS,
  AssigneeRoleFilter,
  assignmentMatchesAssigneeFilter,
  getAssignedPeopleOptions,
} from '../../lib/assignmentFilters';
import { formatAssignmentDueDate, AssignmentDueDateMeta, getDueRelativeTextColor } from '../../lib/assignmentCardMeta';
import { SegmentedPillFilter } from '../ui/SegmentedPillFilter';
import { InboundLeadsManager } from './InboundLeadsManager';
import { PageHeader, PortalProgressBar, StatusTone } from './ui';

type ViewMode = 'inquiries' | 'sprints';
type SprintStatusFilter = 'all' | 'active' | 'completed' | 'overdue';

const ACTIVE_STAGES = new Set<PipelineStage>(['assigned', 'in_progress', 'under_review', 'review']);
const COMPLETED_STAGES = new Set<PipelineStage>(['completed', 'paid']);
const EXCLUDED_LEAD_STAGES = new Set<PipelineStage>(['new_lead', 'lead']);

const VIEW_OPTIONS = [
  { value: 'inquiries', label: 'Inquiries' },
  { value: 'sprints', label: 'Sprints' },
] as const;

interface EnrichedSprint {
  assignment: Assignment;
  squadName: string;
  leadName: string;
  assignees: User[];
  deadlineMs: number | null;
  dueMeta: AssignmentDueDateMeta;
  isActive: boolean;
  isCompleted: boolean;
  isOverdue: boolean;
  statusMeta: { label: string; tone: StatusTone | 'overdue' };
  progress: ChecklistProgress;
}

const SPRINT_STATUS_CHIP_STYLES: Record<StatusTone | 'overdue', { bg: string; text: string }> = {
  active: { bg: 'var(--portal-status-active-soft)', text: 'var(--portal-status-active)' },
  locked: { bg: 'var(--portal-status-locked-soft)', text: 'var(--portal-status-locked)' },
  danger: { bg: 'var(--portal-status-danger-soft)', text: 'var(--portal-status-danger)' },
  overdue: { bg: 'var(--portal-overdue-bg)', text: 'var(--portal-overdue-text)' },
  accent: { bg: 'var(--portal-accent-soft)', text: 'var(--p-accent-text)' },
  muted: { bg: 'var(--p-surface-subtle)', text: 'var(--portal-text-secondary)' },
};

function parseDeadlineStartMs(raw?: string): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const isoDateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoDateMatch) {
    const year = Number(isoDateMatch[1]);
    const month = Number(isoDateMatch[2]) - 1;
    const day = Number(isoDateMatch[3]);
    const d = new Date(year, month, day);
    return Number.isNaN(d.getTime()) ? null : d.getTime();
  }

  const parsed = Date.parse(trimmed);
  if (!Number.isFinite(parsed)) return null;
  const d = new Date(parsed);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function getInitials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function resolveStatusMeta(
  status: PipelineStage,
  isCompleted: boolean,
  isOverdue: boolean
): { label: string; tone: StatusTone | 'overdue' } {
  if (isCompleted) {
    return { label: status === 'paid' ? 'Paid' : 'Completed', tone: 'accent' };
  }
  if (isOverdue) {
    return { label: 'Overdue', tone: 'overdue' };
  }
  if (status === 'under_review' || status === 'review') {
    return { label: 'Under review', tone: 'locked' };
  }
  if (status === 'in_progress') {
    return { label: 'In progress', tone: 'active' };
  }
  return { label: 'Assigned', tone: 'active' };
}

const AssigneeAvatarChip: React.FC<{ user: User }> = ({ user }) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <span
      title={user.name}
      className="inline-flex items-center justify-center w-7 h-7 rounded-full text-[11px] font-semibold border-2 shrink-0 overflow-hidden"
      style={{
        backgroundColor: 'var(--p-surface-subtle)',
        borderColor: 'var(--portal-surface)',
        color: 'var(--portal-text-secondary)',
      }}
    >
      {user.avatarUrl && !imgFailed ? (
        <img
          src={user.avatarUrl}
          alt={user.name}
          className="w-full h-full object-cover"
          onError={() => setImgFailed(true)}
        />
      ) : (
        getInitials(user.name)
      )}
    </span>
  );
};

export const InquiriesAndSprintsView: React.FC = () => {
  const { assignments, groups, users, cloudSyncStatus } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();

  const activeView: ViewMode = searchParams.get('view') === 'sprints' ? 'sprints' : 'inquiries';
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<SprintStatusFilter>('all');
  const [squadFilter, setSquadFilter] = useState<string>('all');
  const [roleFilter, setRoleFilter] = useState<AssigneeRoleFilter>('all');
  const [assignedPersonId, setAssignedPersonId] = useState<string>('');

  const handleViewChange = (nextValue: string) => {
    if (nextValue === 'sprints') {
      setSearchParams({ tab: 'inquiries', view: 'sprints' });
      return;
    }
    setSearchParams({ tab: 'inquiries' });
  };

  const usersById = useMemo(() => {
    const map = new Map<string, User>();
    (users || []).forEach((u) => {
      if (u?.id) map.set(u.id, u);
    });
    return map;
  }, [users]);

  const groupsById = useMemo(() => {
    const map = new Map<string, string>();
    (groups || []).forEach((g) => {
      if (g?.id) map.set(g.id, g.name);
    });
    return map;
  }, [groups]);

  const enrichedSprints = useMemo<EnrichedSprint[]>(() => {
    const now = new Date();
    const todayStartMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    return (assignments || [])
      .filter((asgn): asgn is Assignment => Boolean(asgn && !EXCLUDED_LEAD_STAGES.has(asgn.status)))
      .map((asgn) => {
        const deadlineMs = parseDeadlineStartMs(asgn.sanitizedBrief?.deadline);
        const isCompleted = COMPLETED_STAGES.has(asgn.status);
        const isActive = ACTIVE_STAGES.has(asgn.status);
        const dueMeta = formatAssignmentDueDate(asgn.sanitizedBrief?.deadline, asgn.status, now);
        const isOverdue =
          dueMeta.isOverdue || (deadlineMs !== null && deadlineMs < todayStartMs && !isCompleted);

        const squadName =
          groupsById.get(asgn.squad) || asgn.squad || 'Unassigned Squad';
        const leadName =
          asgn.assignedLeaderName ||
          usersById.get(asgn.assignedLeaderId)?.name ||
          'Direct Management';

        const assignees = (asgn.assignedMemberIds || [])
          .map((id) => usersById.get(id))
          .filter((u): u is User => Boolean(u));

        return {
          assignment: asgn,
          squadName,
          leadName,
          assignees,
          deadlineMs,
          dueMeta,
          isActive,
          isCompleted,
          isOverdue,
          statusMeta: resolveStatusMeta(asgn.status, isCompleted, isOverdue),
          progress: getChecklistProgress(asgn),
        };
      })
      .sort((a, b) => {
        if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;

        if (a.deadlineMs !== null && b.deadlineMs !== null && a.deadlineMs !== b.deadlineMs) {
          return a.deadlineMs - b.deadlineMs;
        }
        if (a.deadlineMs !== null && b.deadlineMs === null) return -1;
        if (a.deadlineMs === null && b.deadlineMs !== null) return 1;

        const aCreated = Date.parse(a.assignment.createdAt || '') || 0;
        const bCreated = Date.parse(b.assignment.createdAt || '') || 0;
        return bCreated - aCreated;
      });
  }, [assignments, groupsById, usersById]);

  const summary = useMemo(() => {
    let active = 0;
    let completed = 0;
    let overdue = 0;
    for (const item of enrichedSprints) {
      if (item.isActive) active += 1;
      if (item.isCompleted) completed += 1;
      if (item.isOverdue) overdue += 1;
    }
    return {
      total: enrichedSprints.length,
      active,
      completed,
      overdue,
    };
  }, [enrichedSprints]);

  const assignedPeopleOptions = useMemo(
    () =>
      getAssignedPeopleOptions(
        enrichedSprints.map((s) => s.assignment),
        usersById
      ),
    [enrichedSprints, usersById]
  );

  const filteredSprints = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedSprints.filter((item) => {
      if (statusFilter === 'active' && !item.isActive) return false;
      if (statusFilter === 'completed' && !item.isCompleted) return false;
      if (statusFilter === 'overdue' && !item.isOverdue) return false;

      if (squadFilter !== 'all' && item.assignment.squad !== squadFilter) {
        return false;
      }

      if (
        !assignmentMatchesAssigneeFilter(
          item.assignment,
          { roleFilter, personId: assignedPersonId },
          usersById
        )
      ) {
        return false;
      }

      if (q) {
        const haystacks = [
          item.assignment.sanitizedBrief?.title || '',
          item.squadName,
          item.assignment.squad,
          item.leadName,
          item.assignment.clientName || '',
          item.assignment.clientCompany || '',
        ];
        if (!haystacks.some((h) => h.toLowerCase().includes(q))) {
          return false;
        }
      }

      return true;
    });
  }, [enrichedSprints, searchQuery, statusFilter, squadFilter, roleFilter, assignedPersonId, usersById]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    statusFilter !== 'all' ||
    squadFilter !== 'all' ||
    roleFilter !== 'all' ||
    assignedPersonId !== '';

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setSquadFilter('all');
    setRoleFilter('all');
    setAssignedPersonId('');
  };

  return (
    <div className="max-w-7xl mx-auto pt-1 space-y-6">
      <PageHeader
        title="Inquiries & Sprints"
        description="Client inquiries from the contact form and the sprints your squads are delivering."
      />

      <div className="flex justify-center">
        <SegmentedPillFilter
          options={VIEW_OPTIONS}
          value={activeView}
          onChange={handleViewChange}
          ariaLabel="Switch between Inquiries and Sprints"
        />
      </div>

      {activeView === 'inquiries' ? (
        <InboundLeadsManager />
      ) : (
        <div className="space-y-6">
          {/* Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { id: 'all' as SprintStatusFilter, label: 'Total sprints', value: summary.total, hint: 'Excluding unconverted leads' },
              { id: 'active' as SprintStatusFilter, label: 'Active', value: summary.active, hint: 'Assigned, in progress, review' },
              { id: 'completed' as SprintStatusFilter, label: 'Completed', value: summary.completed, hint: 'Delivered or settled' },
              { id: 'overdue' as SprintStatusFilter, label: 'Overdue', value: summary.overdue, hint: 'Past deadline, not completed', isOverdueCard: summary.overdue > 0 },
            ].map((card) => {
              const selected = statusFilter === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => setStatusFilter(card.id)}
                  className={`p-4 border text-left rounded-[12px] cursor-pointer dh-portal-card-hover transition-colors duration-150 ${
                    selected ? 'dh-portal-card-hover--selected' : ''
                  }`}
                  style={{
                    backgroundColor: selected ? 'var(--portal-card-selected, var(--portal-accent-soft))' : 'var(--portal-surface)',
                    borderColor: selected ? 'var(--portal-accent)' : 'var(--portal-border)',
                    boxShadow: 'var(--portal-shadow-sm)',
                  }}
                >
                  <span className="text-xs font-medium block" style={{ color: 'var(--portal-text-muted)' }}>
                    {card.label}
                  </span>
                  <div
                    className="font-semibold text-2xl mt-1 tabular-nums"
                    style={{ color: card.isOverdueCard ? 'var(--portal-overdue-text)' : 'var(--portal-text)' }}
                  >
                    {card.value}
                  </div>
                  <p className="text-xs mt-1" style={{ color: 'var(--portal-text-muted)' }}>
                    {card.hint}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Search & Filter Toolbar */}
          <div
            className="p-4 border rounded-[12px]"
            style={{
              backgroundColor: 'var(--portal-surface)',
              borderColor: 'var(--portal-border)',
              boxShadow: 'var(--portal-shadow-sm)',
            }}
          >
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-[18px] h-[18px] pointer-events-none"
                  style={{ color: 'var(--portal-text-muted)' }}
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search sprint, squad, lead, client…"
                  aria-label="Search sprints"
                  className="w-full h-10 pl-10 pr-9 rounded-[8px] border text-sm focus:outline-none focus:ring-2 focus:ring-[var(--portal-accent)] transition-colors duration-150"
                  style={{
                    backgroundColor: 'var(--portal-bg)',
                    borderColor: 'var(--portal-border)',
                    color: 'var(--portal-text)',
                  }}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-[8px] cursor-pointer transition-colors duration-150"
                    style={{ color: 'var(--portal-text-muted)' }}
                  >
                    <X className="w-[18px] h-[18px]" />
                  </button>
                )}
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as SprintStatusFilter)}
                aria-label="Filter by status"
                className="h-10 px-3 rounded-[8px] border text-sm font-medium cursor-pointer focus:outline-none focus:ring-2 focus:ring-[var(--portal-accent)] transition-colors duration-150"
                style={{
                  backgroundColor: 'var(--portal-bg)',
                  borderColor: 'var(--portal-border)',
                  color: 'var(--portal-text)',
                }}
              >
                <option value="all">All statuses</option>
                <option value="active">Active</option>
                <option value="completed">Completed</option>
                <option value="overdue">Overdue</option>
              </select>

              <select
                value={squadFilter}
                onChange={(e) => setSquadFilter(e.target.value)}
                aria-label="Filter by squad"
                className="h-10 px-3 rounded-[8px] border text-sm font-medium cursor-pointer focus:outline-none focus:ring-2 focus:ring-[var(--portal-accent)] transition-colors duration-150 max-w-[200px]"
                style={{
                  backgroundColor: 'var(--portal-bg)',
                  borderColor: 'var(--portal-border)',
                  color: 'var(--portal-text)',
                }}
              >
                <option value="all">All squads</option>
                {(groups || []).map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>

              <SegmentedPillFilter
                options={ASSIGNEE_FILTER_OPTIONS}
                value={roleFilter}
                onChange={(next) => setRoleFilter(next as AssigneeRoleFilter)}
                ariaLabel="Filter sprints by team role"
              />

              <select
                id="sprints-person-filter"
                value={assignedPersonId}
                onChange={(e) => setAssignedPersonId(e.target.value)}
                aria-label="Assigned to"
                className="h-10 px-3 rounded-[8px] border text-sm font-medium cursor-pointer focus:outline-none focus:ring-2 focus:ring-[var(--portal-accent)] transition-colors duration-150 max-w-[210px]"
                style={{
                  backgroundColor: 'var(--portal-bg)',
                  borderColor: 'var(--portal-border)',
                  color: 'var(--portal-text)',
                }}
              >
                <option value="">Assigned to: Anyone</option>
                {assignedPeopleOptions.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name} · {person.roleLabel}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Sprint Table / Cards / States */}
          {cloudSyncStatus === 'syncing' && enrichedSprints.length === 0 ? (
            <div
              className="border rounded-[12px] overflow-hidden"
              style={{
                backgroundColor: 'var(--portal-surface)',
                borderColor: 'var(--portal-border)',
              }}
            >
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="p-4 border-b last:border-b-0 flex items-center justify-between gap-4"
                  style={{ borderColor: 'var(--portal-border)' }}
                >
                  <div className="space-y-2 flex-1">
                    <div className="h-4 w-56 rounded" style={{ backgroundColor: 'var(--p-surface-subtle)' }} />
                    <div className="h-3 w-40 rounded" style={{ backgroundColor: 'var(--p-surface-subtle)' }} />
                  </div>
                  <div className="h-6 w-20 rounded-full" style={{ backgroundColor: 'var(--p-surface-subtle)' }} />
                  <div className="h-2.5 w-44 rounded-full hidden sm:block" style={{ backgroundColor: 'var(--p-surface-subtle)' }} />
                </div>
              ))}
            </div>
          ) : enrichedSprints.length === 0 ? (
            <div
              className="p-10 border rounded-[12px] text-center max-w-lg mx-auto"
              style={{
                backgroundColor: 'var(--portal-surface)',
                borderColor: 'var(--portal-border)',
                boxShadow: 'var(--portal-shadow-sm)',
              }}
            >
              <div
                className="w-10 h-10 rounded-full border flex items-center justify-center mx-auto mb-3"
                style={{
                  backgroundColor: 'var(--p-surface-subtle)',
                  borderColor: 'var(--portal-border)',
                  color: 'var(--portal-text-muted)',
                }}
              >
                <Layers className="w-[18px] h-[18px]" />
              </div>
              <h3 className="text-sm font-semibold" style={{ color: 'var(--portal-text)' }}>
                No sprints yet
              </h3>
              <p className="text-sm mt-1" style={{ color: 'var(--portal-text-muted)' }}>
                Converted inquiries and assigned squad sprints will appear here.
              </p>
            </div>
          ) : filteredSprints.length === 0 ? (
            <div
              className="p-10 border rounded-[12px] text-center max-w-lg mx-auto"
              style={{
                backgroundColor: 'var(--portal-surface)',
                borderColor: 'var(--portal-border)',
                boxShadow: 'var(--portal-shadow-sm)',
              }}
            >
              <div
                className="w-10 h-10 rounded-full border flex items-center justify-center mx-auto mb-3"
                style={{
                  backgroundColor: 'var(--p-surface-subtle)',
                  borderColor: 'var(--portal-border)',
                  color: 'var(--portal-text-muted)',
                }}
              >
                <Layers className="w-[18px] h-[18px]" />
              </div>
              <h3 className="text-sm font-semibold" style={{ color: 'var(--portal-text)' }}>
                No matching sprints
              </h3>
              <p className="text-sm mt-1" style={{ color: 'var(--portal-text-muted)' }}>
                No sprints match your current search or filter criteria.
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-4 h-9 px-4 rounded-[8px] border text-sm font-medium cursor-pointer transition-colors duration-150"
                  style={{
                    backgroundColor: 'var(--p-surface-subtle)',
                    borderColor: 'var(--portal-border)',
                    color: 'var(--portal-text)',
                  }}
                >
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Desktop Sticky-Header Table */}
              <div
                role="table"
                aria-label="Sprints list"
                className="hidden lg:block border rounded-[12px]"
                style={{
                  backgroundColor: 'var(--portal-surface)',
                  borderColor: 'var(--portal-border)',
                  boxShadow: 'var(--portal-shadow-sm)',
                }}
              >
                <div
                  role="row"
                  className="sticky top-[60px] z-10 grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)_124px_148px_132px_276px] items-center gap-4 px-4 py-2.5 border-b rounded-t-[11px] text-[11px] font-semibold uppercase tracking-[0.06em]"
                  style={{
                    backgroundColor: 'var(--p-surface-subtle)',
                    borderColor: 'var(--portal-border)',
                    color: 'var(--portal-text-muted)',
                  }}
                >
                  <div role="columnheader">Sprint</div>
                  <div role="columnheader">Lead</div>
                  <div role="columnheader">Team</div>
                  <div role="columnheader">Due</div>
                  <div role="columnheader">Status</div>
                  <div role="columnheader">Progress</div>
                </div>

                {filteredSprints.map((item) => {
                  const { assignment, squadName, leadName, assignees, dueMeta, isOverdue, statusMeta, progress } = item;
                  const title = assignment.sanitizedBrief?.title || 'Untitled Sprint';
                  const clientLabel = assignment.clientCompany || assignment.clientName;
                  const visibleAssignees = assignees.slice(0, 3);
                  const extraAssignees = Math.max(0, assignees.length - visibleAssignees.length);
                  const chipColors = SPRINT_STATUS_CHIP_STYLES[statusMeta.tone];

                  return (
                    <Link
                      key={assignment.id}
                      role="row"
                      to={`/portal/assignments?id=${encodeURIComponent(assignment.id)}`}
                      className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)_124px_148px_132px_276px] items-center gap-4 px-4 py-3.5 border-b last:border-b-0 last:rounded-b-[11px] transition-colors duration-150 hover:bg-[var(--p-surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--portal-accent)]"
                      style={{ borderColor: 'var(--portal-border)' }}
                    >
                      <div role="cell" className="min-w-0">
                        <div className="text-sm font-semibold truncate" style={{ color: 'var(--portal-text)' }}>
                          {title}
                        </div>
                        <div className="text-xs truncate mt-0.5" style={{ color: 'var(--portal-text-muted)' }}>
                          {squadName.split('&')[0].trim()}
                          {clientLabel ? ` · ${clientLabel}` : ''}
                        </div>
                      </div>

                      <div role="cell" className="min-w-0">
                        <span className="text-sm truncate block" style={{ color: 'var(--portal-text-secondary)' }}>
                          {leadName}
                        </span>
                      </div>

                      <div role="cell" className="flex items-center -space-x-2 min-h-[28px]">
                        {assignees.length === 0 ? (
                          <span className="text-xs" style={{ color: 'var(--portal-text-muted)' }}>
                            No assignees
                          </span>
                        ) : (
                          <>
                            {visibleAssignees.map((member) => (
                              <AssigneeAvatarChip key={member.id} user={member} />
                            ))}
                            {extraAssignees > 0 && (
                              <span
                                className="inline-flex items-center justify-center w-7 h-7 rounded-full text-[11px] font-semibold border-2 tabular-nums"
                                style={{
                                  backgroundColor: 'var(--p-surface-subtle)',
                                  borderColor: 'var(--portal-surface)',
                                  color: 'var(--portal-text-secondary)',
                                }}
                              >
                                +{extraAssignees}
                              </span>
                            )}
                          </>
                        )}
                      </div>

                      <div role="cell" className="min-w-0">
                        <div
                          className="text-sm font-medium tabular-nums truncate"
                          style={{
                            color: 'var(--portal-due-date-text)',
                          }}
                        >
                          {dueMeta.shortDate}
                        </div>
                        {dueMeta.relativeText && (
                          <div
                            className="text-xs tabular-nums truncate mt-0.5"
                            style={{
                              color: getDueRelativeTextColor(isOverdue ? 'overdue' : dueMeta.tone),
                            }}
                          >
                            {dueMeta.relativeText}
                          </div>
                        )}
                      </div>

                      <div role="cell">
                        <span
                          className="inline-flex items-center h-6 px-2.5 rounded-full text-xs font-medium whitespace-nowrap"
                          style={{
                            backgroundColor: chipColors.bg,
                            color: chipColors.text,
                          }}
                        >
                          {statusMeta.label}
                        </span>
                      </div>

                      <div role="cell" className="flex items-center justify-between gap-3">
                        {progress.total === 0 ? (
                          <span className="text-xs" style={{ color: 'var(--portal-text-muted)' }}>
                            No checklist yet
                          </span>
                        ) : (
                          <>
                            <div
                              className="w-[220px] shrink-0"
                              title={`${progress.done} of ${progress.total} checklist items`}
                            >
                              <PortalProgressBar
                                size="xl"
                                value={progress.percent}
                                label={`${title} checklist progress (${progress.done} of ${progress.total})`}
                              />
                            </div>
                            <span
                              className="text-sm font-semibold tabular-nums w-10 text-right shrink-0"
                              style={{ color: 'var(--portal-text)' }}
                            >
                              {progress.percent}%
                            </span>
                          </>
                        )}
                      </div>
                    </Link>
                  );
                })}
              </div>

              {/* Mobile / Tablet Responsive Cards */}
              <div className="lg:hidden space-y-3">
                {filteredSprints.map((item) => {
                  const { assignment, squadName, leadName, assignees, dueMeta, isOverdue, statusMeta, progress } = item;
                  const title = assignment.sanitizedBrief?.title || 'Untitled Sprint';
                  const clientLabel = assignment.clientCompany || assignment.clientName;
                  const visibleAssignees = assignees.slice(0, 3);
                  const extraAssignees = Math.max(0, assignees.length - visibleAssignees.length);
                  const chipColors = SPRINT_STATUS_CHIP_STYLES[statusMeta.tone];

                  return (
                    <Link
                      key={assignment.id}
                      to={`/portal/assignments?id=${encodeURIComponent(assignment.id)}`}
                      className="block p-4 border rounded-[12px] dh-portal-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                      style={{
                        backgroundColor: 'var(--portal-surface)',
                        borderColor: 'var(--portal-border)',
                        boxShadow: 'var(--portal-shadow-sm)',
                      }}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold truncate" style={{ color: 'var(--portal-text)' }}>
                            {title}
                          </h3>
                          <p className="text-xs truncate mt-0.5" style={{ color: 'var(--portal-text-muted)' }}>
                            {squadName.split('&')[0].trim()} · Lead: {leadName}
                            {clientLabel ? ` · ${clientLabel}` : ''}
                          </p>
                        </div>
                        <span
                          className="inline-flex items-center h-6 px-2.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0"
                          style={{
                            backgroundColor: chipColors.bg,
                            color: chipColors.text,
                          }}
                        >
                          {statusMeta.label}
                        </span>
                      </div>

                      <div className="mt-3">
                        {progress.total === 0 ? (
                          <p className="text-xs" style={{ color: 'var(--portal-text-muted)' }}>
                            No checklist yet
                          </p>
                        ) : (
                          <div className="flex items-center gap-3">
                            <div className="flex-1">
                              <PortalProgressBar
                                size="xl"
                                value={progress.percent}
                                label={`${title} checklist progress (${progress.done} of ${progress.total})`}
                              />
                            </div>
                            <span
                              className="text-sm font-semibold tabular-nums shrink-0"
                              style={{ color: 'var(--portal-text)' }}
                            >
                              {progress.percent}%
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-3">
                        <div className="flex items-center -space-x-2 min-h-[28px]">
                          {assignees.length === 0 ? (
                            <span className="text-xs" style={{ color: 'var(--portal-text-muted)' }}>
                              No assignees
                            </span>
                          ) : (
                            <>
                              {visibleAssignees.map((member) => (
                                <AssigneeAvatarChip key={member.id} user={member} />
                              ))}
                              {extraAssignees > 0 && (
                                <span
                                  className="inline-flex items-center justify-center w-7 h-7 rounded-full text-[11px] font-semibold border-2 tabular-nums"
                                  style={{
                                    backgroundColor: 'var(--p-surface-subtle)',
                                    borderColor: 'var(--portal-surface)',
                                    color: 'var(--portal-text-secondary)',
                                  }}
                                >
                                  +{extraAssignees}
                                </span>
                              )}
                            </>
                          )}
                        </div>

                        <div className="text-right min-w-0">
                          <span
                            className="text-xs font-medium tabular-nums block"
                            style={{
                              color: 'var(--portal-due-date-text)',
                            }}
                          >
                            {dueMeta.shortDate}
                          </span>
                          {dueMeta.relativeText && (
                            <span
                              className="text-[11px] tabular-nums block"
                              style={{
                                color: getDueRelativeTextColor(isOverdue ? 'overdue' : dueMeta.tone),
                              }}
                            >
                              {dueMeta.relativeText}
                            </span>
                          )}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
