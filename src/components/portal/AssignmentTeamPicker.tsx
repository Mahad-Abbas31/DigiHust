import React, { useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import type { GroupId, User } from '../../types';
import {
  MAX_ASSIGNMENT_TEAM_MEMBERS,
  getPickerRoleLabel,
  isEligibleAssignmentMember,
} from '../../lib/assignmentEditHelpers';

export interface AssignmentTeamPickerProps {
  users: User[];
  value: string[];
  onChange: (nextMemberIds: string[]) => void;
  excludeUserId?: string;
  squadFilter?: GroupId;
  maxMembers?: number;
  disabled?: boolean;
  id?: string;
}

const ROLE_GROUP_ORDER = ['Specialist', 'Freelancer', 'Intern', 'Group Leader', 'Manager'];

function getInitials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const PickerAvatar: React.FC<{ user: Pick<User, 'name' | 'avatarUrl'> }> = ({ user }) => {
  const [failed, setFailed] = useState(false);

  return (
    <span
      className="inline-flex items-center justify-center w-6 h-6 rounded-full text-[10px] font-semibold border shrink-0 overflow-hidden"
      style={{
        backgroundColor: 'var(--portal-surface)',
        borderColor: 'var(--portal-border)',
        color: 'var(--portal-text-secondary)',
      }}
    >
      {user.avatarUrl && !failed ? (
        <img
          src={user.avatarUrl}
          alt=""
          className="w-full h-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        getInitials(user.name)
      )}
    </span>
  );
};

export const AssignmentTeamPicker: React.FC<AssignmentTeamPickerProps> = ({
  users,
  value,
  onChange,
  excludeUserId,
  squadFilter,
  maxMembers = MAX_ASSIGNMENT_TEAM_MEMBERS,
  disabled = false,
  id = 'assignment-team-picker',
}) => {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const usersById = useMemo(() => {
    const map = new Map<string, User>();
    (users || []).forEach((u) => {
      if (u?.id) map.set(u.id, u);
    });
    return map;
  }, [users]);

  const selectedUsers = useMemo(
    () =>
      value
        .filter((uid) => !excludeUserId || uid !== excludeUserId)
        .map((uid) => usersById.get(uid))
        .filter((u): u is User => Boolean(u)),
    [value, excludeUserId, usersById]
  );

  const selectedSet = useMemo(() => new Set(value), [value]);
  const atLimit = value.length >= maxMembers;

  const groupedCandidates = useMemo(() => {
    const q = query.trim().toLowerCase();
    const candidates = (users || [])
      .filter((u) => isEligibleAssignmentMember(u, excludeUserId))
      .filter((u) => !selectedSet.has(u.id))
      .filter((u) => {
        if (squadFilter && !q) {
          return u.groupId === squadFilter;
        }
        return true;
      })
      .filter((u) => {
        if (!q) return true;
        return (
          u.name.toLowerCase().includes(q) ||
          (u.title || '').toLowerCase().includes(q) ||
          (u.memberId || '').toLowerCase().includes(q)
        );
      });

    const buckets = new Map<string, User[]>();
    candidates.forEach((u) => {
      const roleLabel = getPickerRoleLabel(u);
      const list = buckets.get(roleLabel) || [];
      list.push(u);
      buckets.set(roleLabel, list);
    });

    const groups: { label: string; items: User[] }[] = [];
    for (const label of ROLE_GROUP_ORDER) {
      const items = buckets.get(label);
      if (items && items.length > 0) {
        items.sort((a, b) => a.name.localeCompare(b.name));
        groups.push({ label, items });
        buckets.delete(label);
      }
    }
    buckets.forEach((items, label) => {
      if (items.length > 0) {
        items.sort((a, b) => a.name.localeCompare(b.name));
        groups.push({ label, items });
      }
    });

    return groups;
  }, [users, excludeUserId, selectedSet, squadFilter, query]);

  const flatCandidates = useMemo(
    () => groupedCandidates.flatMap((g) => g.items),
    [groupedCandidates]
  );

  const handleAdd = (user: User) => {
    if (disabled || atLimit || selectedSet.has(user.id)) return;
    onChange([...value, user.id]);
    setQuery('');
    setActiveIndex(0);
    inputRef.current?.focus();
  };

  const handleRemove = (userId: string) => {
    if (disabled) return;
    onChange(value.filter((idItem) => idItem !== userId));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        setActiveIndex(0);
      } else if (flatCandidates.length > 0) {
        setActiveIndex((prev) => (prev + 1) % flatCandidates.length);
      }
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
      } else if (flatCandidates.length > 0) {
        setActiveIndex((prev) => (prev - 1 + flatCandidates.length) % flatCandidates.length);
      }
      return;
    }

    if (e.key === 'Enter' && isOpen && flatCandidates.length > 0) {
      e.preventDefault();
      e.stopPropagation();
      const target = flatCandidates[Math.min(activeIndex, flatCandidates.length - 1)];
      if (target) handleAdd(target);
      return;
    }

    if (e.key === 'Escape' && isOpen) {
      e.preventDefault();
      e.stopPropagation();
      setIsOpen(false);
      return;
    }

    if (e.key === 'Backspace' && !query && selectedUsers.length > 0) {
      e.preventDefault();
      const last = selectedUsers[selectedUsers.length - 1];
      if (last) handleRemove(last.id);
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs" style={{ color: 'var(--portal-text-muted)' }}>
          Search by name, title, or DGH ID to add team members.
        </span>
        <span className="text-xs font-mono shrink-0" style={{ color: 'var(--portal-text-muted)' }}>
          {value.length}/{maxMembers}
        </span>
      </div>

      {/* Selected Member Chips */}
      {selectedUsers.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selectedUsers.map((member) => (
            <span
              key={member.id}
              className="inline-flex items-center gap-1.5 pl-1.5 pr-2 py-1 border text-xs"
              style={{
                backgroundColor: 'var(--p-surface-subtle)',
                borderColor: 'var(--portal-border)',
                borderRadius: '9999px',
                color: 'var(--portal-text)',
              }}
            >
              <PickerAvatar user={member} />
              <span className="font-medium truncate max-w-[140px]">{member.name}</span>
              <span className="text-[11px]" style={{ color: 'var(--portal-text-muted)' }}>
                · {getPickerRoleLabel(member)}
              </span>
              <button
                type="button"
                onClick={() => handleRemove(member.id)}
                disabled={disabled}
                aria-label={`Remove ${member.name}`}
                className="p-0.5 rounded-full cursor-pointer disabled:opacity-40"
                style={{ color: 'var(--portal-text-muted)' }}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Search Input */}
      <div className="relative">
        <Search
          className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          style={{ color: 'var(--portal-text-muted)' }}
        />
        <input
          ref={inputRef}
          id={id}
          type="text"
          value={query}
          disabled={disabled || atLimit}
          onFocus={() => setIsOpen(true)}
          onBlur={() => {
            window.setTimeout(() => setIsOpen(false), 140);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIndex(0);
            setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          role="combobox"
          aria-expanded={isOpen && !atLimit}
          aria-controls={`${id}-listbox`}
          aria-autocomplete="list"
          placeholder={
            atLimit
              ? `Maximum ${maxMembers} members reached`
              : 'Search name, role title, or DGH ID...'
          }
          className="dh-profile-dialog__input"
          style={{ paddingLeft: '36px' }}
        />
      </div>

      {/* Results List */}
      {isOpen && !atLimit && (
        <div
          id={`${id}-listbox`}
          role="listbox"
          aria-label="Available team members"
          className="max-h-52 overflow-y-auto border divide-y"
          style={{
            backgroundColor: 'var(--portal-surface)',
            borderColor: 'var(--portal-border)',
            borderRadius: '10px',
          }}
        >
          {flatCandidates.length === 0 ? (
            <div className="px-3.5 py-3 text-xs" style={{ color: 'var(--portal-text-muted)' }}>
              {query.trim()
                ? 'No matching active members found.'
                : squadFilter
                  ? 'No unassigned members in this squad. Type a name or DGH ID to search across squads.'
                  : 'No more eligible active members available.'}
            </div>
          ) : (
            groupedCandidates.map((group) => (
              <div key={group.label} style={{ borderColor: 'var(--portal-border)' }}>
                <div
                  className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider"
                  style={{
                    backgroundColor: 'var(--p-surface-subtle)',
                    color: 'var(--portal-text-muted)',
                  }}
                >
                  {group.label}
                </div>
                {group.items.map((candidate) => {
                  const flatIdx = flatCandidates.findIndex((c) => c.id === candidate.id);
                  const isHighlighted = flatIdx === activeIndex;
                  return (
                    <button
                      key={candidate.id}
                      type="button"
                      role="option"
                      aria-selected={isHighlighted}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleAdd(candidate);
                      }}
                      className="w-full px-3 py-2 text-left flex items-center justify-between gap-2.5 cursor-pointer transition-colors"
                      style={{
                        backgroundColor: isHighlighted
                          ? 'var(--p-sidebar-pill-hover)'
                          : 'transparent',
                        color: 'var(--portal-text)',
                      }}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <PickerAvatar user={candidate} />
                        <div className="min-w-0">
                          <div className="text-xs font-medium truncate">{candidate.name}</div>
                          <div className="text-[11px] truncate" style={{ color: 'var(--portal-text-muted)' }}>
                            {candidate.title}
                            {candidate.memberId ? ` · ${candidate.memberId}` : ''}
                          </div>
                        </div>
                      </div>
                      <span
                        className="text-[11px] font-medium shrink-0"
                        style={{ color: 'var(--portal-accent-text)' }}
                      >
                        {getPickerRoleLabel(candidate)}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
