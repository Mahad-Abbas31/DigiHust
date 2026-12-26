import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Assignment, PipelineStage, User } from '../../types';
import { getChecklistProgress, ChecklistProgress } from '../../lib/checklistProgress';
import {
  ASSIGNEE_FILTER_OPTIONS,
  AssigneeRoleFilter,
  assignmentMatchesAssigneeFilter,
  getAssignedPeopleOptions,
} from '../../lib/assignmentFilters';
import { SegmentedPillFilter } from '../ui/SegmentedPillFilter';
import { InboundLeadsManager } from './InboundLeadsManager';
import { EmptyState, PageHeader, PortalProgressBar, StatusText, StatusTone } from './ui';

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
  deadlineLabel: string;
  isActive: boolean;
  isCompleted: boolean;
  isOverdue: boolean;
  statusMeta: { label: string; tone: StatusTone };
  progress: ChecklistProgress;
}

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

function formatDeadlineDisplay(raw?: string, ms?: number | null): string {
  if (!raw || !raw.trim()) return 'No deadline';
  if (ms === null || ms === undefined) return raw.trim();
  return new Date(ms).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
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
): { label: string; tone: StatusTone } {
  if (isCompleted) {
    return { label: status === 'paid' ? 'Paid' : 'Completed', tone: 'accent' };
  }
  if (isOverdue) {
    return { label: 'Overdue', tone: 'danger' };
  }
  if (status === 'under_review' || status === 'review') {
    return { label: 'Under Review', tone: 'locked' };
  }
  if (status === 'in_progress') {
    return { label: 'In Progress', tone: 'active' };
  }
  return { label: 'Assigned', tone: 'active' };
}

const AssigneeAvatarChip: React.FC<{ user: User }> = ({ user }) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <span
      title={user.name}
      className="inline-flex items-center justify-center w-6 h-6 rounded-full text-[10px] font-semibold border shrink-0 overflow-hidden"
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
        const isOverdue = deadlineMs !== null && deadlineMs < todayStartMs && !isCompleted;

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
          deadlineLabel: formatDeadlineDisplay(asgn.sanitizedBrief?.deadline, deadlineMs),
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
    <div className="max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Inquiries & Sprints"
        description="Review incoming client briefs and track execution progress across active delivery squads."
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
              { id: 'all' as SprintStatusFilter, label: 'Total Sprints', value: summary.total, hint: 'Excluding unconverted leads' },
              { id: 'active' as SprintStatusFilter, label: 'Active', value: summary.active, hint: 'Assigned, in progress, review' },
              { id: 'completed' as SprintStatusFilter, label: 'Completed', value: summary.completed, hint: 'Delivered or settled' },
              { id: 'overdue' as SprintStatusFilter, label: 'Overdue', value: summary.overdue, hint: 'Past deadline, not completed', isDanger: summary.overdue > 0 },
            ].map((card) => {
              const selected = statusFilter === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => setStatusFilter(card.id)}
                  className={`p-4 border text-left cursor-pointer dh-portal-card-hover ${
                    selected ? 'dh-portal-card-hover--selected' : ''
                  }`}
                  style={{
                    backgroundColor: selected ? 'var(--portal-accent-soft)' : 'var(--portal-surface)',
                    borderColor: selected ? 'var(--portal-accent)' : 'var(--portal-border)',
                    borderRadius: 'var(--portal-radius-md)',
                    boxShadow: 'var(--portal-shadow-sm)',
                  }}
                >
                  <span className="text-xs font-medium block" style={{ color: 'var(--portal-text-muted)' }}>
                    {card.label}
                  </span>
                  <div
                    className="font-semibold text-xl mt-1"
                    style={{ color: card.isDanger ? 'var(--portal-status-danger)' : 'var(--portal-text)' }}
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

          {/* Search & Filters (reusing InboundLeadsManager filter styling) */}
          <div className="p-4 sm:p-5 rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-sm space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex justify-start">
                <SegmentedPillFilter
                  options={ASSIGNEE_FILTER_OPTIONS}
                  value={roleFilter}
                  onChange={(next) => setRoleFilter(next as AssigneeRoleFilter)}
                  ariaLabel="Filter sprints by team role"
                />
              </div>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="sprints-person-filter"
                  className="text-xs font-medium shrink-0"
                  style={{ color: 'var(--portal-text-muted)' }}
                >
                  Assigned to
                </label>
                <select
                  id="sprints-person-filter"
                  value={assignedPersonId}
                  onChange={(e) => setAssignedPersonId(e.target.value)}
                  aria-label="Assigned to"
                  className="px-3 py-2 rounded-xl text-xs font-bold bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[var(--text-heading)] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[var(--brand-teal)]"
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

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="relative flex-1 sm:max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search sprint, squad, lead, client..."
                  aria-label="Search sprints"
                  className="w-full pl-9 pr-8 py-2 rounded-xl text-xs bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[var(--text-heading)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-teal)]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-heading)] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as SprintStatusFilter)}
                  aria-label="Filter by status"
                  className="px-3 py-2 rounded-xl text-xs font-bold bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[var(--text-heading)] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[var(--brand-teal)]"
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active</option>
                  <option value="completed">Completed</option>
                  <option value="overdue">Overdue</option>
                </select>

                <select
                  value={squadFilter}
                  onChange={(e) => setSquadFilter(e.target.value)}
                  aria-label="Filter by squad"
                  className="px-3 py-2 rounded-xl text-xs font-bold bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[var(--text-heading)] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[var(--brand-teal)]"
                >
                  <option value="all">All Squads</option>
                  {(groups || []).map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Sprint Cards Grid / States */}
          {cloudSyncStatus === 'syncing' && enrichedSprints.length === 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="p-4 border space-y-3"
                  style={{
                    backgroundColor: 'var(--portal-surface)',
                    borderColor: 'var(--portal-border)',
                    borderRadius: 'var(--portal-radius-md)',
                  }}
                >
                  <div className="h-3.5 w-28 rounded" style={{ backgroundColor: 'var(--p-surface-subtle)' }} />
                  <div className="h-4 w-3/4 rounded" style={{ backgroundColor: 'var(--p-surface-subtle)' }} />
                  <div className="h-3 w-1/2 rounded" style={{ backgroundColor: 'var(--p-surface-subtle)' }} />
                  <div className="h-2 w-full rounded" style={{ backgroundColor: 'var(--p-surface-subtle)' }} />
                </div>
              ))}
            </div>
          ) : enrichedSprints.length === 0 ? (
            <EmptyState
              title="No Sprints Yet"
              description="Converted inquiries and assigned project sprints will appear here once created."
            />
          ) : filteredSprints.length === 0 ? (
            <EmptyState
              title="No Matching Sprints"
              description="No sprints match your current search or filter criteria."
              action={
                hasActiveFilters ? (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="px-3.5 py-2 text-xs font-medium cursor-pointer"
                    style={{
                      borderRadius: 'var(--portal-radius-sm)',
                      backgroundColor: 'var(--portal-accent)',
                      color: 'var(--portal-accent-contrast)',
                    }}
                  >
                    Reset Filters
                  </button>
                ) : undefined
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredSprints.map((item) => {
                const { assignment, squadName, leadName, assignees, deadlineLabel, isOverdue, statusMeta, progress } = item;
                const title = assignment.sanitizedBrief?.title || 'Untitled Sprint';
                const clientLabel = assignment.clientCompany || assignment.clientName;
                const visibleAssignees = assignees.slice(0, 3);
                const extraAssignees = Math.max(0, assignees.length - visibleAssignees.length);

                return (
                  <Link
                    key={assignment.id}
                    to={`/portal/assignments?id=${encodeURIComponent(assignment.id)}`}
                    className="flex flex-col justify-between p-4 border dh-portal-card-hover"
                    style={{
                      backgroundColor: 'var(--portal-surface)',
                      borderColor: 'var(--portal-border)',
                      borderRadius: 'var(--portal-radius-md)',
                      boxShadow: 'var(--portal-shadow-sm)',
                    }}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="text-xs font-medium truncate"
                          style={{ color: 'var(--portal-text-secondary)' }}
                        >
                          {squadName.split('&')[0].trim()}
                        </span>
                        <StatusText label={statusMeta.label} tone={statusMeta.tone} />
                      </div>

                      <div>
                        <h3
                          className="font-semibold text-sm line-clamp-1"
                          style={{ color: 'var(--portal-text)' }}
                        >
                          {title}
                        </h3>
                        <p
                          className="text-xs mt-1 truncate"
                          style={{ color: 'var(--portal-text-muted)' }}
                        >
                          Lead: {leadName}
                          {clientLabel ? ` · ${clientLabel}` : ''}
                        </p>
                      </div>
                    </div>

                    <div
                      className="mt-4 pt-3 border-t space-y-2.5"
                      style={{ borderColor: 'var(--portal-border)' }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center -space-x-1.5 min-h-[24px]">
                          {assignees.length === 0 ? (
                            <span
                              className="text-[11px]"
                              style={{ color: 'var(--portal-text-muted)' }}
                            >
                              No assignees
                            </span>
                          ) : (
                            <>
                              {visibleAssignees.map((member) => (
                                <AssigneeAvatarChip key={member.id} user={member} />
                              ))}
                              {extraAssignees > 0 && (
                                <span
                                  className="inline-flex items-center justify-center h-6 px-1.5 rounded-full text-[10px] font-semibold border"
                                  style={{
                                    backgroundColor: 'var(--p-surface-subtle)',
                                    borderColor: 'var(--portal-border)',
                                    color: 'var(--portal-text-secondary)',
                                  }}
                                >
                                  +{extraAssignees}
                                </span>
                              )}
                            </>
                          )}
                        </div>

                        <span
                          className="text-xs font-mono shrink-0"
                          style={{
                            color: isOverdue
                              ? 'var(--portal-status-danger)'
                              : 'var(--portal-text-muted)',
                          }}
                        >
                          Due {deadlineLabel}
                        </span>
                      </div>

                      {progress.total === 0 ? (
                        <p
                          className="text-xs"
                          style={{ color: 'var(--portal-text-muted)' }}
                        >
                          No checklist yet
                        </p>
                      ) : (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span style={{ color: 'var(--portal-text-secondary)' }}>
                              Checklist
                            </span>
                            <span
                              className="font-mono"
                              style={{ color: 'var(--portal-text-muted)' }}
                            >
                              {progress.done}/{progress.total} · {progress.percent}%
                            </span>
                          </div>
                          <PortalProgressBar
                            value={progress.percent}
                            label={`${title} checklist progress (${progress.done} of ${progress.total})`}
                          />
                        </div>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
