import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Search,
  MoreHorizontal,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { User, GroupId, UserStatus } from '../../../types';
import { realtimeSync } from '../../../lib/realtimeSync';
import { getUserAssignmentCounts } from '../../../lib/assignmentFilters';
import {
  PortalModal,
  IdCell,
  StatusText,
  HIERARCHY_TIER_LABELS,
  getHierarchyBucket,
  getDisplayRoleLabel,
  getUserStatusDisplay,
  sortUsersByHierarchy,
} from '../../portal/ui';

interface PeopleDirectoryProps {
  onSelectUser: (user: User) => void;
  onOpenQuickInvite: () => void;
}

export const PeopleDirectory: React.FC<PeopleDirectoryProps> = ({
  onSelectUser,
  onOpenQuickInvite,
}) => {
  const { users, groups, assignments, currentUser, currentTier, deleteUserAccount, showToast, siteContent, updatePinnedMembers, changeUserStatus, reassignUserSquad } = useApp();

  const isManagement = currentTier === 'ceo' || currentTier === 'manager' || currentUser?.role === 'management';
  const isLeader = currentTier === 'group_leader' || currentUser?.role === 'group_leader';

  // State
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [squadFilter, setSquadFilter] = useState<string>(isLeader && currentUser?.groupId ? currentUser.groupId : 'all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sortField, setSortField] = useState<'hierarchy' | 'name' | 'projects'>('hierarchy');
  const [sortAsc, setSortAsc] = useState(true);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const tableWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (tableWrapRef.current && !tableWrapRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuId(null);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  // Pinned Member IDs | read from SiteContent (Supabase-backed, cross-device)
  const pinnedIds: string[] = siteContent?.pinnedMemberIds || [];

  useEffect(() => {
    const unsub = realtimeSync.subscribe((payload) => {
      if (payload.type === 'PINNED_UPDATED' && Array.isArray(payload.data)) {
        updatePinnedMembers(payload.data);
      }
    });
    return unsub;
  }, []);

  const togglePinUser = (userId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const isPinned = pinnedIds.includes(userId);
    const updated = isPinned ? pinnedIds.filter((id) => id !== userId) : [...pinnedIds, userId];
    updatePinnedMembers(updated);
    realtimeSync.broadcast('PINNED_UPDATED', updated);
    showToast(isPinned ? 'Member unpinned.' : 'Member pinned to top.', 'info');
  };

  // Helper to check CEO (strictly real role/tier, never guessed from job title)
  const isCeoOrFounder = (u: User) => {
    return u.isCeoMaster === true || u.roleTier === 'ceo';
  };

  // Selected row IDs for bulk actions
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatusModal, setBulkStatusModal] = useState(false);
  const [bulkStatus, setBulkStatus] = useState<UserStatus>('active');
  const [bulkReason, setBulkReason] = useState('');
  const [bulkSquadModal, setBulkSquadModal] = useState(false);
  const [bulkSquad, setBulkSquad] = useState<GroupId>('tech');

  const assignmentCountByUser = useMemo(() => {
    const counts = new Map<string, number>();
    for (const u of users) {
      counts.set(u.id, getUserAssignmentCounts(u.id, assignments).total);
    }
    return counts;
  }, [users, assignments]);

  // Filtered and Sorted Users (Hierarchy default, or active column sort)
  const filteredUsers = useMemo(() => {
    const matching = users.filter((u) => {
      // Permission scoping: Leader can only view own squad
      if (isLeader && currentUser?.groupId && u.groupId !== currentUser.groupId) {
        return false;
      }

      // Search match
      const term = searchTerm.toLowerCase();
      const matchSearch =
        u.name.toLowerCase().includes(term) ||
        u.email.toLowerCase().includes(term) ||
        (u.memberId && u.memberId.toLowerCase().includes(term)) ||
        u.title.toLowerCase().includes(term) ||
        u.specialties.some((s) => s.toLowerCase().includes(term));

      if (!matchSearch) return false;

      // Role filter
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;

      // Squad filter
      if (squadFilter !== 'all' && u.groupId !== squadFilter) return false;

      // Status filter
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;

      return true;
    });

    if (sortField === 'hierarchy') {
      return sortUsersByHierarchy(matching, pinnedIds);
    }

    return [...matching].sort((a, b) => {
      let valA: string | number = (a.name || '').toLowerCase();
      let valB: string | number = (b.name || '').toLowerCase();

      if (sortField === 'projects') {
        valA = assignmentCountByUser.get(a.id) ?? 0;
        valB = assignmentCountByUser.get(b.id) ?? 0;
      }

      if (valA < valB) return sortAsc ? -1 : 1;
      if (valA > valB) return sortAsc ? 1 : -1;
      return 0;
    });
  }, [users, searchTerm, roleFilter, squadFilter, statusFilter, sortField, sortAsc, isLeader, currentUser, pinnedIds, assignmentCountByUser]);

  const cycleColumnSort = (field: 'name' | 'projects') => {
    if (sortField !== field) {
      setSortField(field);
      setSortAsc(true);
    } else if (sortAsc) {
      setSortAsc(false);
    setSortField('hierarchy');
    setSortAsc(true);
    }
  };

  const bucketCounts = useMemo(() => {
    const counts: Record<number, number> = {};
    filteredUsers.forEach((u) => {
      const b = getHierarchyBucket(u);
      counts[b] = (counts[b] || 0) + 1;
    });
    return counts;
  }, [filteredUsers]);

  // Bulk Actions
  const toggleSelectAll = () => {
    if (selectedIds.length === filteredUsers.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredUsers.map((u) => u.id));
    }
  };

  const toggleSelectUser = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBulkStatusApply = () => {
    if (!bulkReason.trim()) {
      showToast('A reason is required for bulk status audit logging.', 'warning');
      return;
    }
    selectedIds.forEach((id) => changeUserStatus(id, bulkStatus, bulkReason, currentUser?.name || 'Management'));
    setBulkStatusModal(false);
    setSelectedIds([]);
    setBulkReason('');
    showToast('Member statuses updated.', 'success');
  };

  const handleBulkSquadApply = () => {
    selectedIds.forEach((id) => reassignUserSquad(id, bulkSquad));
    setBulkSquadModal(false);
    setSelectedIds([]);
    showToast('Squad reassignment complete.', 'success');
  };

  const exportToCSV = () => {
    const targetUsers = selectedIds.length > 0
      ? users.filter((u) => selectedIds.includes(u.id))
      : filteredUsers;

    const headers = ['ID', 'Name', 'Email', 'Role', 'Title', 'Squad', 'Status', 'Projects'];
    const rows = targetUsers.map((u) => [
      u.memberId || u.id,
      `"${u.name}"`,
      u.email,
      getDisplayRoleLabel(u),
      `"${u.title}"`,
      u.groupId || 'Executive',
      u.status,
      assignmentCountByUser.get(u.id) ?? 0,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `digihust_people_export_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const renderStatus = (st: UserStatus) => {
    const { label, tone } = getUserStatusDisplay(st);
    return <StatusText label={label} tone={tone} />;
  };

  return (
    <div className="space-y-4">

      {/* Top Search & Action Bar */}
      <div
        className="p-3.5 border flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3"
        style={{
          backgroundColor: 'var(--portal-surface)',
          borderColor: 'var(--portal-border)',
          borderRadius: 'var(--portal-radius-md)',
        }}
      >
        {/* Search */}
        <div className="relative flex-1">
          <Search
            className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--portal-text-muted)' }}
          />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by name, ID, email, or title..."
            className="w-full pl-9 pr-3 py-1.5 border text-xs focus:outline-none transition-colors"
            style={{
              backgroundColor: 'var(--p-input-bg)',
              borderColor: 'var(--p-border-strong)',
              borderRadius: 'var(--p-radius-sm)',
              color: 'var(--p-text)',
            }}
          />
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-2.5 py-1.5 border text-xs font-medium focus:outline-none"
            style={{
              backgroundColor: 'var(--p-input-bg)',
              borderColor: 'var(--p-border-strong)',
              borderRadius: 'var(--p-radius-sm)',
              color: 'var(--p-text)',
            }}
          >
            <option value="all">All Roles</option>
            <option value="management">Management</option>
            <option value="group_leader">Group Leaders</option>
            <option value="freelancer">Freelancers</option>
            <option value="intern">Interns</option>
          </select>

          {!isLeader && (
            <select
              value={squadFilter}
              onChange={(e) => setSquadFilter(e.target.value)}
              className="px-2.5 py-1.5 border text-xs font-medium focus:outline-none"
              style={{
                backgroundColor: 'var(--p-input-bg)',
                borderColor: 'var(--p-border-strong)',
                borderRadius: 'var(--p-radius-sm)',
                color: 'var(--p-text)',
              }}
            >
              <option value="all">All Squads</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          )}

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 border text-xs font-medium focus:outline-none"
            style={{
              backgroundColor: 'var(--p-input-bg)',
              borderColor: 'var(--p-border-strong)',
              borderRadius: 'var(--p-radius-sm)',
              color: 'var(--p-text)',
            }}
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="on_leave">On Leave</option>
            <option value="suspended">Suspended</option>
            <option value="pending_onboarding">Pending Onboarding</option>
          </select>

          {sortField !== 'hierarchy' && (
            <button
              type="button"
              onClick={() => {
                setSortField('hierarchy');
                setSortAsc(true);
              }}
              className="px-2.5 py-1.5 border text-xs font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--portal-surface)',
                borderColor: 'var(--portal-border)',
                borderRadius: 'var(--portal-radius-sm)',
                color: 'var(--portal-text-secondary)',
              }}
            >
              Reset Order
            </button>
          )}

          <button
            type="button"
            onClick={exportToCSV}
            className="px-3 py-1.5 border text-xs font-medium cursor-pointer"
            style={{
              backgroundColor: 'var(--portal-surface)',
              borderColor: 'var(--portal-border)',
              borderRadius: 'var(--portal-radius-sm)',
              color: 'var(--portal-text)',
            }}
            title="Export filtered records to CSV"
          >
            Export
          </button>

          {isManagement && (
            <button
              type="button"
              onClick={onOpenQuickInvite}
              className="px-3 py-1.5 text-xs font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--portal-accent)',
                color: 'var(--portal-accent-contrast)',
                borderRadius: 'var(--portal-radius-sm)',
              }}
            >
              Invite Talent
            </button>
          )}
        </div>
      </div>

      {/* Bulk Action Strip */}
      {selectedIds.length > 0 && isManagement && (
        <div
          className="p-3 border flex flex-wrap items-center justify-between gap-3 text-xs"
          style={{
            backgroundColor: 'var(--portal-surface)',
            borderColor: 'var(--portal-border)',
            borderRadius: 'var(--portal-radius-md)',
          }}
        >
          <span className="font-medium" style={{ color: 'var(--portal-text)' }}>
            {selectedIds.length} selected
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setBulkStatusModal(true)}
              className="px-2.5 py-1 border text-xs font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--portal-surface)',
                borderColor: 'var(--portal-border)',
                borderRadius: 'var(--portal-radius-sm)',
                color: 'var(--portal-text)',
              }}
            >
              Bulk Change Status
            </button>
            <button
              type="button"
              onClick={() => setBulkSquadModal(true)}
              className="px-2.5 py-1 border text-xs font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--portal-surface)',
                borderColor: 'var(--portal-border)',
                borderRadius: 'var(--portal-radius-sm)',
                color: 'var(--portal-text)',
              }}
            >
              Bulk Reassign Squad
            </button>
            <button
              type="button"
              onClick={exportToCSV}
              className="px-2.5 py-1 border text-xs font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--portal-surface)',
                borderColor: 'var(--portal-border)',
                borderRadius: 'var(--portal-radius-sm)',
                color: 'var(--portal-text)',
              }}
            >
              Export Selected
            </button>
          </div>
        </div>
      )}

      {/* People Table: checkbox | Name | ID | Title | Squad | Status | Projects | Actions */}
      <div
        ref={tableWrapRef}
        className="border"
        style={{
          backgroundColor: 'var(--p-surface)',
          borderColor: 'var(--p-border)',
          borderRadius: 'var(--p-radius-md)',
          boxShadow: 'var(--p-shadow-sm)',
        }}
      >
        <table className="dh-portal-table text-left text-xs">
          <thead>
            <tr
              className="text-xs font-semibold"
              style={{
                backgroundColor: 'var(--p-table-header-bg)',
                color: 'var(--p-text)',
              }}
            >
              {isManagement && (
                <th
                  className="dh-col-check sticky top-0 z-10 px-2.5 py-2.5 text-center border-b"
                  style={{
                    backgroundColor: 'var(--p-table-header-bg)',
                    borderColor: 'var(--p-border-strong)',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={selectedIds.length === filteredUsers.length && filteredUsers.length > 0}
                    onChange={toggleSelectAll}
                    className="w-3.5 h-3.5 cursor-pointer align-middle accent-[var(--p-accent)]"
                    aria-label="Select all"
                  />
                </th>
              )}
              <th
                onClick={() => cycleColumnSort('name')}
                className="dh-col-name sticky top-0 z-10 px-3 py-2.5 cursor-pointer select-none border-b"
                style={{
                  backgroundColor: 'var(--p-table-header-bg)',
                  borderColor: 'var(--p-border-strong)',
                  color: 'var(--p-text)',
                }}
              >
                <span className="inline-flex items-center gap-1">
                  <span>Name</span>
                  {sortField === 'name' ? (
                    sortAsc ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />
                  ) : (
                    <ArrowUpDown className="w-3 h-3 opacity-60" />
                  )}
                </span>
              </th>
              <th
                className="dh-col-id sticky top-0 z-10 px-3 py-2.5 border-b"
                style={{
                  backgroundColor: 'var(--p-table-header-bg)',
                  borderColor: 'var(--p-border-strong)',
                  color: 'var(--p-text)',
                }}
              >
                ID
              </th>
              <th
                className="dh-col-title sticky top-0 z-10 px-3 py-2.5 border-b"
                style={{
                  backgroundColor: 'var(--p-table-header-bg)',
                  borderColor: 'var(--p-border-strong)',
                  color: 'var(--p-text)',
                }}
              >
                Title
              </th>
              <th
                className="dh-col-squad sticky top-0 z-10 px-3 py-2.5 border-b"
                style={{
                  backgroundColor: 'var(--p-table-header-bg)',
                  borderColor: 'var(--p-border-strong)',
                  color: 'var(--p-text)',
                }}
              >
                Squad
              </th>
              <th
                className="dh-col-status sticky top-0 z-10 px-3 py-2.5 border-b"
                style={{
                  backgroundColor: 'var(--p-table-header-bg)',
                  borderColor: 'var(--p-border-strong)',
                  color: 'var(--p-text)',
                }}
              >
                Status
              </th>
              <th
                onClick={() => cycleColumnSort('projects')}
                className="dh-col-projects sticky top-0 z-10 px-3 py-2.5 text-right cursor-pointer select-none border-b"
                style={{
                  backgroundColor: 'var(--p-table-header-bg)',
                  borderColor: 'var(--p-border-strong)',
                  color: 'var(--p-text)',
                }}
              >
                <span className="inline-flex items-center justify-end gap-1">
                  <span>Projects</span>
                  {sortField === 'projects' ? (
                    sortAsc ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />
                  ) : (
                    <ArrowUpDown className="w-3 h-3 opacity-60" />
                  )}
                </span>
              </th>
              <th
                className="dh-col-actions sticky top-0 z-10 px-2 py-2.5 text-right border-b"
                style={{
                  backgroundColor: 'var(--p-table-header-bg)',
                  borderColor: 'var(--p-border-strong)',
                  color: 'var(--p-text)',
                }}
              >
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {filteredUsers.length === 0 ? (
              <tr>
                <td
                  colSpan={isManagement ? 8 : 7}
                  className="p-8 text-center text-xs"
                  style={{ color: 'var(--p-text-3)' }}
                >
                  No matching persons found in the directory.
                </td>
              </tr>
            ) : (
              filteredUsers.map((person, idx) => {
                const group = groups.find((g) => g.id === person.groupId);
                const isSelected = selectedIds.includes(person.id);
                const currentBucket = getHierarchyBucket(person);
                const prevBucket = idx > 0 ? getHierarchyBucket(filteredUsers[idx - 1]) : -1;
                const showTierDivider = sortField === 'hierarchy' && currentBucket !== prevBucket;
                const menuOpen = openMenuId === person.id;
                const isPinned = pinnedIds.includes(person.id);
                const squadLabel = group ? group.name : 'Executive';

                return (
                  <React.Fragment key={person.id}>
                    {showTierDivider && (
                      <tr>
                        <td
                          colSpan={isManagement ? 8 : 7}
                          className="px-3 py-2 text-[13px] font-semibold border-t border-b"
                          style={{
                            backgroundColor: 'var(--p-section-bg)',
                            borderColor: 'var(--p-border-strong)',
                            color: 'var(--p-text)',
                          }}
                        >
                          <span>{HIERARCHY_TIER_LABELS[currentBucket]}</span>
                          <span className="ml-2 font-normal text-xs" style={{ color: 'var(--p-text-3)' }}>
                            {bucketCounts[currentBucket] || 0}
                          </span>
                        </td>
                      </tr>
                    )}
                    <tr
                      onClick={() => onSelectUser(person)}
                      className="border-b last:border-b-0 hover:bg-[var(--p-row-hover)] cursor-pointer transition-colors"
                      style={{
                        borderColor: 'var(--p-border)',
                        backgroundColor: isSelected ? 'var(--p-row-selected, var(--p-accent-soft))' : undefined,
                      }}
                    >
                      {isManagement && (
                        <td
                          className="dh-col-check px-2.5 py-2.5 text-center align-middle"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSelectUser(person.id);
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => {}}
                            className="w-3.5 h-3.5 cursor-pointer align-middle accent-[var(--p-accent)]"
                            aria-label={`Select ${person.name}`}
                          />
                        </td>
                      )}

                      {/* Name: 32px round avatar + full name (wraps up to 2 lines, never ellipsis) */}
                      <td className="dh-col-name px-3 py-2.5 align-middle">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={person.avatarUrl}
                            alt={person.name}
                            className="w-8 h-8 rounded-full object-cover shrink-0 border"
                            style={{ borderColor: 'var(--p-border)' }}
                          />
                          <span
                            className="dh-name-wrap font-medium text-[13px]"
                            style={{ color: 'var(--p-text)' }}
                            title={person.name}
                          >
                            {person.name}
                          </span>
                        </div>
                      </td>

                      {/* ID: plain monospace 13px copyable */}
                      <td className="dh-col-id px-3 py-2.5 align-middle">
                        <IdCell value={person.memberId} />
                      </td>

                      {/* Title: clamped to 2 lines with full title tooltip */}
                      <td
                        className="dh-col-title px-3 py-2.5 align-middle"
                        style={{ color: 'var(--p-text-2)' }}
                        title={person.title || ''}
                      >
                        <span className="dh-clamp-2 text-xs">{person.title || '—'}</span>
                      </td>

                      {/* Squad: clamped to 2 lines with full squad tooltip */}
                      <td
                        className="dh-col-squad px-3 py-2.5 align-middle"
                        style={{ color: 'var(--p-text-2)' }}
                        title={squadLabel}
                      >
                        <span className="dh-clamp-2 text-xs">{squadLabel}</span>
                      </td>

                      {/* Status: 6px dot + plain text */}
                      <td className="dh-col-status px-3 py-2.5 align-middle whitespace-nowrap">
                        {renderStatus(person.status)}
                      </td>

                      {/* Projects */}
                      <td
                        className="dh-col-projects px-3 py-2.5 text-right align-middle tabular-nums"
                        style={{ color: 'var(--p-text)' }}
                      >
                        {assignmentCountByUser.get(person.id) ?? 0}
                      </td>

                      {/* Actions: single "..." menu */}
                      <td
                        className="dh-col-actions px-2 py-2.5 text-right align-middle relative"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-block relative">
                          <button
                            type="button"
                            aria-label={`Actions for ${person.name}`}
                            aria-expanded={menuOpen}
                            onClick={() => setOpenMenuId(menuOpen ? null : person.id)}
                            className="p-1 border cursor-pointer"
                            style={{
                              borderRadius: 'var(--p-radius-sm)',
                              borderColor: menuOpen ? 'var(--p-border-strong)' : 'transparent',
                              backgroundColor: menuOpen ? 'var(--p-surface-subtle)' : 'transparent',
                              color: 'var(--p-text-3)',
                            }}
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>
                          {menuOpen && (
                            <div
                              className="absolute right-0 mt-1 w-40 border py-1 z-30 text-left"
                              style={{
                                backgroundColor: 'var(--p-surface)',
                                borderColor: 'var(--p-border)',
                                borderRadius: 'var(--p-radius-md)',
                                boxShadow: 'var(--p-shadow-menu)',
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  onSelectUser(person);
                                }}
                                className="w-full text-left px-3 py-1.5 text-xs font-medium hover:bg-[var(--p-row-hover)] cursor-pointer"
                                style={{ color: 'var(--p-text)' }}
                              >
                                Profile
                              </button>

                              {isManagement && !isCeoOrFounder(person) && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    setOpenMenuId(null);
                                    togglePinUser(person.id, e);
                                  }}
                                  className="w-full text-left px-3 py-1.5 text-xs font-medium hover:bg-[var(--p-row-hover)] cursor-pointer"
                                  style={{ color: 'var(--p-text)' }}
                                >
                                  {isPinned ? 'Unpin' : 'Pin'}
                                </button>
                              )}

                              {isManagement && person.id !== currentUser?.id && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    if (
                                      confirm(
                                        `Permanently remove ${person.name} (${person.title || person.role}) from the platform database and website team roster?`
                                      )
                                    ) {
                                      deleteUserAccount(person.id);
                                    }
                                  }}
                                  className="w-full text-left px-3 py-1.5 text-xs font-medium hover:bg-[var(--p-row-hover)] cursor-pointer"
                                  style={{ color: 'var(--p-status-danger)' }}
                                >
                                  Remove
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Bulk Status Modal */}
      <PortalModal
        open={bulkStatusModal}
        onClose={() => setBulkStatusModal(false)}
        labelledBy="bulk-status-modal-title"
        maxWidthClassName="max-w-md"
        panelClassName="p-6 space-y-4"
      >
        <h3 id="bulk-status-modal-title" className="font-bold text-lg text-[var(--text-heading)]">Bulk Status Transition</h3>
            <p className="text-xs text-[var(--text-body)]">
              Update status for {selectedIds.length} selected person records.
            </p>

            <div>
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1">New Status</label>
              <select
                value={bulkStatus}
                onChange={(e) => setBulkStatus(e.target.value as UserStatus)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[var(--text-heading)] text-xs"
              >
                <option value="active">Active & Available</option>
                <option value="on_leave">On Leave</option>
                <option value="suspended">Suspended</option>
                <option value="pending_onboarding">Pending Onboarding</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1">Audit Reason *</label>
              <textarea
                required
                rows={2}
                value={bulkReason}
                onChange={(e) => setBulkReason(e.target.value)}
                placeholder="e.g. Annual squad review re-certification."
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[var(--text-heading)] text-xs"
              />
            </div>

            <div className="flex justify-end space-x-2 pt-2">
              <button
                onClick={() => setBulkStatusModal(false)}
                className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-xs text-[var(--text-body)]"
              >
                Cancel
              </button>
              <button
                onClick={handleBulkStatusApply}
                className="px-5 py-2 rounded-xl bg-[var(--brand-teal)] text-white font-bold text-xs"
              >
                Apply Bulk Status
              </button>
            </div>
      </PortalModal>

      {/* Bulk Squad Modal */}
      <PortalModal
        open={bulkSquadModal}
        onClose={() => setBulkSquadModal(false)}
        labelledBy="bulk-squad-modal-title"
        maxWidthClassName="max-w-md"
        panelClassName="p-6 space-y-4"
      >
        <h3 id="bulk-squad-modal-title" className="font-bold text-lg text-[var(--text-heading)]">Bulk Squad Reassignment</h3>
            <p className="text-xs text-[var(--text-body)]">
              Reassign {selectedIds.length} selected persons to a new squad.
            </p>

            <div>
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1">Target Squad</label>
              <select
                value={bulkSquad}
                onChange={(e) => setBulkSquad(e.target.value as GroupId)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[var(--text-heading)] text-xs"
              >
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end space-x-2 pt-2">
              <button
                onClick={() => setBulkSquadModal(false)}
                className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-xs text-[var(--text-body)]"
              >
                Cancel
              </button>
              <button
                onClick={handleBulkSquadApply}
                className="px-5 py-2 rounded-xl bg-[var(--brand-teal)] text-white font-bold text-xs"
              >
                Apply Squad Move
              </button>
            </div>
      </PortalModal>

    </div>
  );
};
