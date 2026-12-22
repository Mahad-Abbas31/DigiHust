import React, { useState } from 'react';
import type { Assignment, Group, User } from '../../types';
import { getChecklistProgress } from '../../lib/checklistProgress';
import {
  formatAssignmentDueDate,
  formatAssignmentStatusLabel,
} from '../../lib/assignmentCardMeta';
import { PortalProgressBar } from './ui';

export interface AssignmentSelectorCardProps {
  assignment: Assignment;
  squad?: Group;
  usersById: ReadonlyMap<string, User>;
  selected: boolean;
  showSquadChip: boolean;
  onSelect: () => void;
}

function getInitials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const CardAvatar: React.FC<{ user: Pick<User, 'name' | 'avatarUrl'> }> = ({ user }) => {
  const [failed, setFailed] = useState(false);

  return (
    <span
      title={user.name}
      className="inline-flex items-center justify-center w-7 h-7 rounded-full text-[11px] font-semibold leading-none shrink-0 overflow-hidden"
      style={{
        backgroundColor: 'var(--p-surface-subtle)',
        boxShadow: '0 0 0 2px var(--portal-surface)',
        color: 'var(--portal-text-secondary)',
      }}
    >
      {user.avatarUrl && !failed ? (
        <img
          src={user.avatarUrl}
          alt={user.name}
          className="w-full h-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        getInitials(user.name)
      )}
    </span>
  );
};

export const AssignmentSelectorCard: React.FC<AssignmentSelectorCardProps> = ({
  assignment,
  squad,
  usersById,
  selected,
  showSquadChip,
  onSelect,
}) => {
  const statusLabel = formatAssignmentStatusLabel(assignment.status);
  const progress = getChecklistProgress(assignment);
  const dueMeta = formatAssignmentDueDate(assignment.sanitizedBrief?.deadline, assignment.status);

  const memberUsers = (assignment.assignedMemberIds || [])
    .map((id) => usersById.get(id))
    .filter((u): u is User => Boolean(u));
  const visibleMembers = memberUsers.slice(0, 3);
  const extraCount = Math.max(0, memberUsers.length - visibleMembers.length);

  const squadLabel = squad?.name ? squad.name.split('&')[0].trim() : assignment.squad;
  const title = assignment.sanitizedBrief?.title || 'Untitled assignment';
  const scope = assignment.sanitizedBrief?.scope || '';

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={selected ? 'true' : undefined}
      className={`w-full text-left block p-[18px] border cursor-pointer space-y-3 dh-portal-card-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)] ${
        selected ? 'dh-portal-card-hover--selected' : ''
      }`}
      style={{
        backgroundColor: selected ? 'var(--portal-card-selected, var(--portal-accent-soft))' : 'var(--portal-surface)',
        borderColor: selected ? 'var(--portal-accent)' : 'var(--portal-border)',
        borderRadius: '12px',
        boxShadow: 'var(--portal-shadow-sm)',
      }}
    >
      {/* Row 1: Status chip + optional management-only squad chip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          className="inline-flex items-center h-6 px-2.5 text-xs font-medium border rounded-full"
          style={{
            backgroundColor: 'var(--p-surface-subtle)',
            borderColor: 'var(--portal-border)',
            color: 'var(--portal-text-secondary)',
          }}
        >
          {statusLabel}
        </span>

        {showSquadChip && squadLabel && (
          <span
            className="inline-flex items-center h-6 px-2.5 text-xs font-medium border rounded-full truncate max-w-[160px]"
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

      {/* Row 2: Title (up to 2 lines) */}
      <h3
        className="font-semibold text-sm leading-snug line-clamp-2 break-words"
        style={{ color: 'var(--portal-text)' }}
      >
        {title}
      </h3>

      {/* Row 3: Scope (muted, up to 2 lines) */}
      {scope && (
        <p
          className="text-xs leading-relaxed line-clamp-2 break-words"
          style={{ color: 'var(--portal-text-muted)' }}
        >
          {scope}
        </p>
      )}

      {/* Row 4: Progress row */}
      {progress.total === 0 ? (
        <p className="text-xs" style={{ color: 'var(--portal-text-muted)' }}>
          No checklist yet
        </p>
      ) : (
        <div className="space-y-1.5">
          <PortalProgressBar
            value={progress.percent}
            size="lg"
            label={`${title} checklist progress`}
          />
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="tabular-nums" style={{ color: 'var(--portal-text-muted)' }}>
              {progress.done} of {progress.total} {progress.total === 1 ? 'step' : 'steps'}
            </span>
            <span className="font-semibold tabular-nums" style={{ color: 'var(--portal-text)' }}>
              {progress.percent}%
            </span>
          </div>
        </div>
      )}

      {/* Row 5: Footer (Due date left + avatar stack right) */}
      <div className="flex items-center justify-between gap-2 pt-0.5">
        <div className="flex items-center gap-1.5 min-w-0 text-xs">
          {dueMeta.isOverdue && (
            <span
              className="inline-flex items-center h-6 px-2 text-xs font-medium rounded-full shrink-0"
              style={{
                backgroundColor: 'var(--p-surface-subtle)',
                color: 'var(--portal-status-danger)',
                border: '1px solid var(--portal-border)',
              }}
            >
              Overdue
            </span>
          )}
          <span
            className="truncate tabular-nums"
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
          <div className="flex items-center -space-x-2 shrink-0">
            {visibleMembers.map((member) => (
              <CardAvatar key={member.id} user={member} />
            ))}
            {extraCount > 0 && (
              <span
                className="inline-flex items-center justify-center min-w-[28px] h-7 px-1.5 rounded-full text-[11px] font-semibold leading-none tabular-nums"
                style={{
                  backgroundColor: 'var(--p-surface-subtle)',
                  boxShadow: '0 0 0 2px var(--portal-surface)',
                  color: 'var(--portal-text-secondary)',
                }}
              >
                +{extraCount}
              </span>
            )}
          </div>
        )}
      </div>
    </button>
  );
};
