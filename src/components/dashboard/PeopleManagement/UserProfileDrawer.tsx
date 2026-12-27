import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useApp } from '../../../context/AppContext';
import { User, UserNoteKind, UserRole, UserStatus, GroupId, SplitOverride } from '../../../types';
import { PRESET_AVATARS, SHORT_INFO_MAX, isValidPortfolioUrl } from '../../portal/PortalNavbar';
import { compressAvatarFile } from '../../../lib/utils';
import { PERMISSIONS, getUserRoleTier } from '../../../lib/permissions';
import {
  USER_NOTE_BODY_MAX,
  USER_NOTE_KIND_OPTIONS,
  getUserNoteKindLabel,
  getUserNoteBadgeStyle,
} from '../../../lib/userNotes';
import {
  PortalModal,
  IdCell,
  StatusText,
  Tag as NeutralTag,
  PortalProgressBar,
  getDisplayRoleLabel,
  getUserStatusDisplay,
  formatJoinedDate,
} from '../../portal/ui';
import {
  getUserAssignments,
  getUserAssignmentCounts,
  buildUserActivityHistory,
} from '../../../lib/assignmentFilters';
import { computeOverallPercent, isInternUser } from '../../../lib/internTasks';
import { getChecklistProgress } from '../../../lib/checklistProgress';
import { formatAssignmentDueDate, formatAssignmentStatusLabel } from '../../../lib/assignmentCardMeta';

interface UserProfileDrawerProps {
  user: User | null;
  onClose: () => void;
}

export const UserProfileDrawer: React.FC<UserProfileDrawerProps> = ({ user, onClose }) => {
  const {
    currentUser,
    currentTier,
    groups,
    assignments,
    certificates,
    payouts,
    internTasks,
    loadInternTasks,
    userNotesByTarget,
    notesLoadingTargets,
    notesAvailable,
    loadUserNotes,
    updateUserProfile,
    changeUserStatus,
    addUserNote,
    deleteUserNote,
    setUserSplitOverride,
    reassignUserSquad,
    changeUserRole,
    deleteUserAccount,
    showToast,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'overview' | 'workload' | 'financials' | 'history' | 'notes' | 'documents'>('overview');

  // Edit states
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editHourlyRate, setEditHourlyRate] = useState<number>(0);
  const [editBio, setEditBio] = useState('');
  const [editSpecialties, setEditSpecialties] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAvatarUrl, setEditAvatarUrl] = useState('');
  const [editShortInfo, setEditShortInfo] = useState('');
  const [editPortfolioUrl, setEditPortfolioUrl] = useState('');
  const [editPortfolioError, setEditPortfolioError] = useState<string | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const drawerFileInputRef = React.useRef<HTMLInputElement>(null);

  // Status Change State
  const [newStatus, setNewStatus] = useState<UserStatus>('active');
  const [statusReason, setStatusReason] = useState('');
  const [showStatusModal, setShowStatusModal] = useState(false);

  // Role / Squad Promotion Dialog State
  const [newRole, setNewRole] = useState<UserRole>('freelancer');
  const [newGroupId, setNewGroupId] = useState<GroupId>('tech');
  const [showRoleConfirm, setShowRoleConfirm] = useState(false);

  // Note State
  const [noteText, setNoteText] = useState('');
  const [noteKind, setNoteKind] = useState<UserNoteKind>('message');
  const [isPostingNote, setIsPostingNote] = useState(false);

  // Split Override State
  const [hasSplitOverride, setHasSplitOverride] = useState(false);
  const [overrideMgmt, setOverrideMgmt] = useState(15);
  const [overrideLdr, setOverrideLdr] = useState(25);
  const [overrideFl, setOverrideFl] = useState(60);

  if (!user || !currentUser) return null;

  const effectiveTier = getUserRoleTier(currentUser);
  const isManagement = PERMISSIONS.canDistributeRoles(effectiveTier);
  const isLeaderOrManagement = isManagement || effectiveTier === 'group_leader';
  const isSelf = currentUser.id === user.id;
  const canEdit = isManagement || isSelf;
  const targetIsIntern = isInternUser(user);

  const drawerNotes = userNotesByTarget[user.id] || [];
  const notesLoading = Boolean(notesLoadingTargets[user.id]);

  useEffect(() => {
    if (activeTab === 'notes' && (isManagement || isSelf)) {
      void loadUserNotes(user.id, { force: true });
    }
  }, [activeTab, user.id, isManagement, isSelf, loadUserNotes]);

  useEffect(() => {
    if (targetIsIntern && isLeaderOrManagement) {
      void loadInternTasks({ minIntervalMs: 60_000 });
    }
  }, [targetIsIntern, isLeaderOrManagement, loadInternTasks]);

  const userInternTasks = targetIsIntern
    ? internTasks.filter((t) => t.internUserId === user.id)
    : [];
  const userInternOverallPct = targetIsIntern ? computeOverallPercent(userInternTasks) : null;

  // Pull real member assignments & chronological activity events
  const userAssignments = getUserAssignments(user.id, assignments);
  const assignmentCounts = getUserAssignmentCounts(user.id, assignments);
  const activityEvents = buildUserActivityHistory(user.id, assignments, certificates, 50);

  // Pull ledger payouts
  const userPayouts = payouts.filter((p) => p.userId === user.id);
  const totalEarned = userPayouts.reduce((acc, p) => acc + p.amount, 0) || user.totalEarnings;

  const startEdit = () => {
    setEditTitle(user.title);
    setEditHourlyRate(user.hourlyRate || 30);
    setEditBio(user.bio || '');
    setEditSpecialties(user.specialties.join(', '));
    setEditPhone(user.phone || '');
    setEditAvatarUrl(user.avatarUrl || '');
    setEditShortInfo(user.shortInfo || '');
    setEditPortfolioUrl(user.portfolioUrl || '');
    setEditPortfolioError(null);
    setIsEditing(true);
  };

  const saveEdit = async () => {
    if (isSavingEdit) return;
    if (!isValidPortfolioUrl(editPortfolioUrl)) {
      setEditPortfolioError('Must be a valid https:// link');
      document.getElementById('drawer-portfolio-url')?.focus();
      return;
    }
    setIsSavingEdit(true);
    const result = await updateUserProfile(user.id, {
      shortInfo: editShortInfo.trim(),
      portfolioUrl: editPortfolioUrl.trim(),
      title: editTitle,
      hourlyRate: editHourlyRate,
      bio: editBio,
      specialties: editSpecialties.split(',').map((s) => s.trim()).filter(Boolean),
      phone: editPhone,
      avatarUrl: editAvatarUrl || user.avatarUrl,
    });
    setIsSavingEdit(false);
    if (!result.success) {
      // LOGIC-002: keep the editor open so the input can be fixed and retried
      const err = result.error || '';
      if (err.includes('users_portfolio_url_https_chk')) {
        setEditPortfolioError('Must be a valid https:// link');
        document.getElementById('drawer-portfolio-url')?.focus();
        showToast('Must be a valid https:// link', 'error', 'Save Failed');
      } else if (err.includes('users_short_info_len_chk')) {
        showToast(`Short info must be 1–${SHORT_INFO_MAX} characters.`, 'error', 'Save Failed');
      } else {
        showToast(err || 'Profile could not be saved. Please try again.', 'error', 'Save Failed');
      }
      return;
    }
    setIsEditing(false);
    showToast('Profile details updated successfully!', 'success');
  };

  const handleStatusSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusReason.trim()) {
      showToast('A reason is required for status transition audits.', 'warning');
      return;
    }
    changeUserStatus(user.id, newStatus, statusReason, currentUser.name);
    setShowStatusModal(false);
    setStatusReason('');
  };

  const handleRoleSquadConfirm = () => {
    changeUserRole(user.id, newRole);
    reassignUserSquad(user.id, newGroupId);
    setShowRoleConfirm(false);
    showToast('Member role and squad updated.', 'success');
  };

  const handleDeleteMember = () => {
    if (confirm(`Are you sure you want to permanently remove ${user.name} from the portal? All assigned records will be updated.`)) {
      deleteUserAccount(user.id);
      onClose();
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = noteText.trim();
    if (!trimmed || noteText.length > USER_NOTE_BODY_MAX || isPostingNote || !isManagement) return;
    setIsPostingNote(true);
    const result = await addUserNote(user.id, trimmed, noteKind);
    setIsPostingNote(false);
    if (!result?.success) {
      return;
    }
    setNoteText('');
    setNoteKind('message');
    showToast('Note sent.', 'success');
  };

  const handleSaveSplitOverride = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasSplitOverride) {
      setUserSplitOverride(user.id, undefined);
    } else {
      setUserSplitOverride(user.id, {
        managementPct: overrideMgmt,
        leaderPct: overrideLdr,
        freelancerPct: overrideFl,
      });
    }
    alert('Split configuration updated.');
  };

  const getStatusBadge = (st: UserStatus) => {
    switch (st) {
      case 'active':
        return <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[var(--p-success-soft)] text-[var(--p-status-active)] border border-[var(--p-success-border)]">Active</span>;
      case 'on_leave':
        return <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[var(--p-warning-soft)] text-[var(--p-status-locked)] border border-[var(--p-warning-border)]">On Leave</span>;
      case 'suspended':
        return <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[var(--p-danger-soft)] text-[var(--p-status-danger)] border border-[var(--p-danger-border)]">Suspended</span>;
      case 'pending_onboarding':
        return <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[var(--p-info-soft)] text-[var(--p-info)] border border-[var(--p-info-border)]">Pending Onboarding</span>;
      case 'inactive':
      default:
        return <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[var(--p-surface-subtle)] text-[var(--text-body)] border border-[var(--p-border)]">Inactive</span>;
    }
  };

  return (
    <AnimatePresence>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Profile drawer for ${user.name}`}
        className="fixed inset-0 z-[9980] flex justify-end bg-black/60"
      >
        <motion.div
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'spring', damping: 25, stiffness: 200 }}
          className="relative w-full max-w-2xl bg-[var(--bg-page)] border-l border-[var(--border-subtle)] h-full flex flex-col shadow-2xl overflow-hidden"
        >
          {/* Header Banner */}
          <div className="p-6 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] relative flex-shrink-0">
            <button
              onClick={onClose}
              className="absolute top-5 right-5 p-2 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-heading)] hover:bg-[var(--bg-subtle)] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-start space-x-4">
              <img
                src={user.avatarUrl}
                alt={user.name}
                className="w-16 h-16 rounded-2xl object-cover ring-2 ring-[var(--brand-teal)] shadow-lg flex-shrink-0"
              />
              <div className="flex-1 pr-8">
                <div className="flex items-center space-x-3 mb-1">
                  {user.memberId && <IdCell value={user.memberId} />}
                  <span className="text-xs" style={{ color: 'var(--portal-text-secondary)' }}>
                    {getDisplayRoleLabel(user)}
                  </span>
                  <StatusText {...getUserStatusDisplay(user.status)} />
                </div>
                <h2 className="font-semibold text-xl" style={{ color: 'var(--portal-text)' }}>{user.name}</h2>
                <p className="text-xs" style={{ color: 'var(--portal-text-muted)' }}>{user.title}</p>
                {(() => {
                  const joinedLabel = formatJoinedDate(user.joinedAt);
                  if (!joinedLabel) return null;
                  return (
                    <div className="flex items-center space-x-4 text-xs mt-1.5" style={{ color: 'var(--portal-text-muted)' }}>
                      <span>Joined: {joinedLabel}</span>
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Quick Action Bar for Management */}
            {isManagement && (
              <div className="flex flex-wrap items-center gap-2 mt-5 pt-4 border-t border-[var(--border-subtle)]/60">
                <button
                  onClick={() => {
                    setNewStatus(user.status);
                    setShowStatusModal(true);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--bg-subtle)] text-xs font-bold text-[var(--text-body)] border border-[var(--border-subtle)] transition-colors cursor-pointer"
                >
                  Change Status
                </button>
                <button
                  onClick={() => {
                    setNewRole(user.role);
                    setNewGroupId(user.groupId || 'tech');
                    setShowRoleConfirm(true);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--bg-subtle)] text-xs font-bold text-[var(--text-body)] border border-[var(--border-subtle)] transition-colors cursor-pointer"
                >
                  Promote / Move Squad
                </button>
                <button
                  onClick={startEdit}
                  className="px-3 py-1.5 rounded-lg bg-[var(--brand-teal)] hover:bg-[var(--brand-teal-hover)] text-xs font-bold text-white shadow-sm transition-colors cursor-pointer"
                >
                  Edit Profile
                </button>
                <button
                  onClick={handleDeleteMember}
                  className="px-3 py-1.5 rounded-lg bg-[var(--p-danger-soft)] hover:opacity-85 text-xs font-bold text-[var(--p-status-danger)] border border-[var(--p-danger-border)] transition-colors cursor-pointer ml-auto"
                >
                  Remove Member
                </button>
              </div>
            )}
          </div>

          {/* Navigation Tabs */}
          <div className="flex border-b border-[var(--border-subtle)] px-6 bg-[var(--bg-surface)] overflow-x-auto scrollbar-none flex-shrink-0">
            {[
              { id: 'overview', label: 'Overview' },
              { id: 'workload', label: `Projects (${userAssignments.length})` },
              { id: 'history', label: `History (${activityEvents.length})` },
              { id: 'notes', label: `Notes (${drawerNotes.length})` },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id as any)}
                className={`py-3 px-3 text-xs font-bold whitespace-nowrap transition-colors border-b-2 cursor-pointer ${
                  activeTab === t.id
                    ? 'text-[var(--text-heading)] border-[var(--brand-teal)]'
                    : 'text-[var(--text-muted)] border-transparent hover:text-[var(--text-body)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Tab Content Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">

            {/* ── TAB 1: OVERVIEW ── */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                {isEditing ? (
                  <div className="space-y-4 bg-[var(--bg-surface)] p-5 rounded-2xl border border-[var(--border-subtle)]">
                    <h4 className="text-xs font-bold text-[var(--text-heading)] uppercase tracking-wider">Edit Profile Details</h4>
                    <div className="p-3.5 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] space-y-3">
                      <label className="block text-[11px] font-bold text-[var(--brand-teal)] uppercase">Profile Avatar Picture</label>
                      <div className="flex items-center space-x-3">
                        <img
                          src={editAvatarUrl || user.avatarUrl}
                          alt="Avatar Preview"
                          className="w-12 h-12 rounded-xl object-cover ring-2 ring-[var(--brand-teal)]/40 shadow"
                        />
                        <div className="flex-1 space-y-2">
                          <div className="flex flex-wrap gap-2">
                            <input
                              type="file"
                              ref={drawerFileInputRef}
                              accept="image/*"
                              className="hidden"
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                try {
                                  showToast('Optimizing and loading photo...', 'info');
                                  const optimizedUrl = await compressAvatarFile(file, 320, 0.85);
                                  setEditAvatarUrl(optimizedUrl);
                                  showToast('Photo optimized & loaded successfully!', 'success');
                                } catch (err) {
                                  console.error('Photo optimization error:', err);
                                  showToast('Failed to load image. Please try another.', 'error');
                                }
                              }}
                            />
                            <button
                              type="button"
                              onClick={() => drawerFileInputRef.current?.click()}
                              className="px-2.5 py-1 rounded-lg bg-[var(--brand-teal)] hover:bg-[var(--brand-teal-hover)] text-white text-[11px] font-bold cursor-pointer transition-colors"
                            >
                              Upload Photo
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const initialsUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}&background=1F7A8C&color=fff&size=256`;
                                setEditAvatarUrl(initialsUrl);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-heading)] text-[11px] font-medium cursor-pointer hover:bg-[var(--bg-subtle)]"
                            >
                              Use Initials
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Preset Avatar Selection */}
                      <div className="grid grid-cols-6 gap-1.5 pt-1">
                        {PRESET_AVATARS.slice(0, 6).map((avatar, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setEditAvatarUrl(avatar)}
                            className={`aspect-square rounded-lg overflow-hidden border-2 cursor-pointer transition-all ${
                              editAvatarUrl === avatar ? 'border-[var(--brand-teal)] ring-1 ring-[var(--brand-teal)]' : 'border-[var(--border-subtle)] hover:border-[var(--brand-teal)]/50'
                            }`}
                          >
                            <img src={avatar} alt={`Avatar ${idx + 1}`} className="w-full h-full object-cover" />
                          </button>
                        ))}
                      </div>

                      <input
                        type="url"
                        value={editAvatarUrl}
                        onChange={(e) => setEditAvatarUrl(e.target.value)}
                        placeholder="Or paste image URL (https://...)"
                        className="w-full px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-heading)] text-[11px] font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[var(--text-muted)] mb-1">Job Title</label>
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[var(--text-heading)] text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[var(--text-muted)] mb-1">Phone / WhatsApp</label>
                      <input
                        type="text"
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[var(--text-heading)] text-xs"
                      />
                    </div>
                    <div>
                      <label htmlFor="drawer-short-info" className="block text-[11px] text-[var(--text-muted)] mb-1">Short Info (team card)</label>
                      <input
                        id="drawer-short-info"
                        type="text"
                        maxLength={SHORT_INFO_MAX}
                        value={editShortInfo}
                        onChange={(e) => setEditShortInfo(e.target.value.slice(0, SHORT_INFO_MAX))}
                        aria-describedby="drawer-short-info-count"
                        className="w-full px-3 py-2 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[var(--text-heading)] text-xs"
                      />
                      <p id="drawer-short-info-count" className="mt-1 text-right text-[11px] text-[var(--text-muted)]" aria-live="polite">
                        {editShortInfo.length}/{SHORT_INFO_MAX}
                      </p>
                    </div>
                    <div>
                      <label htmlFor="drawer-portfolio-url" className="block text-[11px] text-[var(--text-muted)] mb-1">Portfolio Link (optional)</label>
                      <input
                        id="drawer-portfolio-url"
                        type="text"
                        inputMode="url"
                        value={editPortfolioUrl}
                        onChange={(e) => {
                          setEditPortfolioUrl(e.target.value);
                          if (editPortfolioError && isValidPortfolioUrl(e.target.value)) setEditPortfolioError(null);
                        }}
                        onBlur={() => setEditPortfolioError(isValidPortfolioUrl(editPortfolioUrl) ? null : 'Must be a valid https:// link')}
                        placeholder="https://..."
                        aria-invalid={!!editPortfolioError}
                        aria-describedby={editPortfolioError ? 'drawer-portfolio-url-error' : undefined}
                        className={`w-full px-3 py-2 rounded-xl bg-[var(--bg-page)] border text-[var(--text-heading)] text-xs font-mono ${
                          editPortfolioError ? 'border-[var(--p-status-danger)]' : 'border-[var(--border-subtle)]'
                        }`}
                      />
                      {editPortfolioError && (
                        <p id="drawer-portfolio-url-error" role="alert" className="mt-1 text-[11px] font-semibold text-[var(--p-status-danger)]">
                          {editPortfolioError}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="block text-[11px] text-[var(--text-muted)] mb-1">Skills & Specialties (comma separated)</label>
                      <input
                        type="text"
                        value={editSpecialties}
                        onChange={(e) => setEditSpecialties(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[var(--text-heading)] text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[var(--text-muted)] mb-1">Bio</label>
                      <textarea
                        rows={3}
                        value={editBio}
                        onChange={(e) => setEditBio(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[var(--text-heading)] text-xs"
                      />
                    </div>
                    <div className="flex justify-end space-x-2 pt-2">
                      <button
                        onClick={() => setIsEditing(false)}
                        className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] text-xs text-[var(--text-body)]"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={saveEdit}
                        disabled={isSavingEdit}
                        aria-busy={isSavingEdit}
                        className="px-4 py-1.5 rounded-lg bg-[var(--brand-teal)] text-white font-bold text-xs disabled:opacity-60"
                      >
                        {isSavingEdit ? 'Saving…' : 'Save Changes'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Assignment Stat Strip */}
                    <div className="grid grid-cols-2 gap-3">
                      <div className="p-4 border text-center" style={{ backgroundColor: 'var(--portal-surface)', borderColor: 'var(--portal-border)', borderRadius: 'var(--portal-radius-sm)' }}>
                        <span className="text-xs" style={{ color: 'var(--portal-text-muted)' }}>Active assignments</span>
                        <p className="font-semibold text-lg mt-0.5 tabular-nums" style={{ color: 'var(--portal-text)' }}>
                          {assignmentCounts.active}
                        </p>
                      </div>
                      <div className="p-4 border text-center" style={{ backgroundColor: 'var(--portal-surface)', borderColor: 'var(--portal-border)', borderRadius: 'var(--portal-radius-sm)' }}>
                        <span className="text-xs" style={{ color: 'var(--portal-text-muted)' }}>Completed</span>
                        <p className="font-semibold text-lg mt-0.5 tabular-nums" style={{ color: 'var(--portal-text)' }}>
                          {assignmentCounts.completed}
                        </p>
                      </div>
                    </div>

                    {targetIsIntern && isLeaderOrManagement && (
                      <Link
                        to={`/portal/intern-tasks?intern=${encodeURIComponent(user.id)}`}
                        onClick={onClose}
                        className="p-4 border flex items-center justify-between gap-3 dh-portal-card-hover"
                        style={{
                          backgroundColor: 'var(--portal-surface)',
                          borderColor: 'var(--portal-border)',
                          borderRadius: 'var(--portal-radius-md)',
                        }}
                      >
                        <span className="text-xs font-semibold" style={{ color: 'var(--portal-text)' }}>
                          Intern tasks
                        </span>
                        <span className="text-xs tabular-nums" style={{ color: 'var(--portal-accent)' }}>
                          {userInternOverallPct !== null ? `Overall: ${userInternOverallPct}%` : 'Open tasks'}
                        </span>
                      </Link>
                    )}

                    {/* Contact & Verification info */}
                    <div className="p-5 border space-y-3 text-xs" style={{ backgroundColor: 'var(--portal-surface)', borderColor: 'var(--portal-border)', borderRadius: 'var(--portal-radius-md)' }}>
                      <h4 className="font-semibold" style={{ color: 'var(--portal-text)' }}>
                        Identity & Credentials
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" style={{ color: 'var(--portal-text-secondary)' }}>
                        <div>
                          <span className="block" style={{ color: 'var(--portal-text-muted)' }}>Email Address:</span>
                          <span className="font-semibold" style={{ color: 'var(--portal-text)' }}>{user.email || '—'}</span>
                        </div>
                        <div>
                          <span className="block" style={{ color: 'var(--portal-text-muted)' }}>Phone / WhatsApp:</span>
                          <span className="font-semibold" style={{ color: 'var(--portal-text)' }}>{user.phone?.trim() || '—'}</span>
                        </div>
                      </div>
                    </div>

                    {/* Bio */}
                    {user.bio && (
                      <div className="p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs">
                        <h4 className="font-bold text-[var(--text-heading)] mb-2">Professional Bio</h4>
                        <p className="text-[var(--text-body)] leading-relaxed">{user.bio}</p>
                      </div>
                    )}

                    {/* Skills Tags */}
                    <div className="p-5 border" style={{ backgroundColor: 'var(--portal-surface)', borderColor: 'var(--portal-border)', borderRadius: 'var(--portal-radius-md)' }}>
                      <h4 className="text-xs font-semibold mb-3" style={{ color: 'var(--portal-text)' }}>
                        Skillsets
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {user.specialties.map((spec) => (
                          <NeutralTag key={spec}>{spec}</NeutralTag>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* ── TAB 2: PROJECTS (REAL ASSIGNMENTS) ── */}
            {activeTab === 'workload' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4
                    className="text-xs font-semibold uppercase tracking-wider"
                    style={{ color: 'var(--portal-text)' }}
                  >
                    Assigned Projects
                  </h4>
                  <Link
                    to="/portal/assignments"
                    onClick={onClose}
                    className="text-xs font-medium hover:underline"
                    style={{ color: 'var(--portal-accent)' }}
                  >
                    Open Assignments
                  </Link>
                </div>

                {userAssignments.length === 0 ? (
                  <div
                    className="p-8 text-center border text-xs"
                    style={{
                      backgroundColor: 'var(--portal-surface)',
                      borderColor: 'var(--portal-border)',
                      borderRadius: 'var(--portal-radius-md)',
                      color: 'var(--portal-text-muted)',
                    }}
                  >
                    No assignments yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {userAssignments.map((asgn) => {
                      const progress = getChecklistProgress(asgn);
                      const dueMeta = formatAssignmentDueDate(asgn.sanitizedBrief?.deadline, asgn.status);
                      const statusLabel = formatAssignmentStatusLabel(asgn.status);
                      const title = asgn.sanitizedBrief?.title || 'Untitled assignment';

                      return (
                        <Link
                          key={asgn.id}
                          to={`/portal/assignments?id=${encodeURIComponent(asgn.id)}`}
                          onClick={onClose}
                          className="block p-4 border space-y-3 dh-portal-card-hover"
                          style={{
                            backgroundColor: 'var(--portal-surface)',
                            borderColor: 'var(--portal-border)',
                            borderRadius: 'var(--portal-radius-md)',
                          }}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <h5 className="font-semibold text-sm min-w-0" style={{ color: 'var(--portal-text)' }}>
                              {title}
                            </h5>
                            <span
                              className="text-[11px] font-medium px-2 py-0.5 border shrink-0"
                              style={{
                                borderRadius: '9999px',
                                backgroundColor: 'var(--portal-accent-soft)',
                                borderColor: 'var(--portal-border)',
                                color: 'var(--portal-accent-text, var(--portal-text))',
                              }}
                            >
                              {statusLabel}
                            </span>
                          </div>

                          <div className="space-y-1.5">
                            <PortalProgressBar
                              value={progress.done}
                              max={progress.total > 0 ? progress.total : 1}
                              label={`${title} checklist progress`}
                              variant="compact"
                            />
                            <div
                              className="flex items-center justify-between text-xs tabular-nums"
                              style={{ color: 'var(--portal-text-muted)' }}
                            >
                              <span>
                                {progress.total > 0
                                  ? `${progress.done} of ${progress.total} ${progress.total === 1 ? 'step' : 'steps'}`
                                  : 'No steps added'}
                              </span>
                              <span>{dueMeta.compactLabel}</span>
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ── TAB 3: ACTIVITY HISTORY ── */}
            {activeTab === 'history' && (
              <div className="space-y-4">
                <h4
                  className="text-xs font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--portal-text)' }}
                >
                  Activity History
                </h4>

                {activityEvents.length === 0 ? (
                  <div
                    className="p-6 text-center border text-xs"
                    style={{
                      backgroundColor: 'var(--portal-surface)',
                      borderColor: 'var(--portal-border)',
                      borderRadius: 'var(--portal-radius-md)',
                      color: 'var(--portal-text-muted)',
                    }}
                  >
                    No activity yet.
                  </div>
                ) : (
                  <div
                    className="relative border-l-2 ml-3 pl-4 space-y-3"
                    style={{ borderColor: 'var(--portal-border)' }}
                  >
                    {activityEvents.map((event) => {
                      const parsedMs = Date.parse(event.timestamp);
                      const formattedDate = Number.isFinite(parsedMs)
                        ? new Date(parsedMs).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })
                        : event.timestamp;

                      return (
                        <div key={event.id} className="relative">
                          <div
                            className="absolute -left-[23px] top-2 w-2.5 h-2.5 rounded-full border-2"
                            style={{
                              backgroundColor: 'var(--portal-accent)',
                              borderColor: 'var(--portal-surface)',
                            }}
                          />
                          <div
                            className="p-3.5 border text-xs space-y-1"
                            style={{
                              backgroundColor: 'var(--portal-surface)',
                              borderColor: 'var(--portal-border)',
                              borderRadius: 'var(--portal-radius-sm)',
                            }}
                          >
                            <p className="font-medium" style={{ color: 'var(--portal-text)' }}>
                              {event.label}
                            </p>
                            <p className="text-[11px] tabular-nums" style={{ color: 'var(--portal-text-muted)' }}>
                              {formattedDate}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ── TAB 4: NOTES ── */}
            {activeTab === 'notes' && (
              <div className="space-y-4">
                <h4
                  className="text-xs font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--portal-text)' }}
                >
                  Notes
                </h4>

                {isManagement && (
                  <form
                    onSubmit={handleAddNote}
                    className="p-4 border space-y-3"
                    style={{
                      backgroundColor: 'var(--portal-surface)',
                      borderColor: 'var(--portal-border)',
                      borderRadius: 'var(--portal-radius-md)',
                    }}
                  >
                    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Note type">
                      {USER_NOTE_KIND_OPTIONS.map((opt) => {
                        const selected = noteKind === opt.value;
                        const badgeStyle = getUserNoteBadgeStyle(opt.value);
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => setNoteKind(opt.value)}
                            className="px-3 py-1 text-xs font-medium border cursor-pointer"
                            style={{
                              borderRadius: '9999px',
                              backgroundColor: selected ? badgeStyle.backgroundColor : 'transparent',
                              color: selected ? badgeStyle.color : 'var(--portal-text-secondary)',
                              borderColor: selected ? badgeStyle.borderColor : 'var(--portal-border)',
                            }}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>

                    <textarea
                      rows={3}
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      placeholder="Write a note for this team member..."
                      className="w-full px-3.5 py-2.5 border text-xs focus:outline-none resize-y"
                      style={{
                        backgroundColor: 'var(--portal-input-bg, var(--portal-bg))',
                        borderColor: 'var(--portal-border)',
                        borderRadius: 'var(--portal-radius-sm)',
                        color: 'var(--portal-text)',
                      }}
                    />

                    <div className="flex items-center justify-between gap-3">
                      <span
                        className="text-xs tabular-nums"
                        style={{
                          color:
                            noteText.length > USER_NOTE_BODY_MAX
                              ? 'var(--p-status-danger)'
                              : 'var(--portal-text-muted)',
                        }}
                      >
                        {noteText.length} / {USER_NOTE_BODY_MAX}
                      </span>

                      <button
                        type="submit"
                        disabled={
                          isPostingNote ||
                          noteText.trim().length === 0 ||
                          noteText.length > USER_NOTE_BODY_MAX
                        }
                        className="px-4 py-2 font-semibold text-xs disabled:opacity-50 cursor-pointer"
                        style={{
                          backgroundColor: 'var(--portal-accent)',
                          color: 'var(--portal-accent-contrast)',
                          borderRadius: 'var(--portal-radius-sm)',
                        }}
                      >
                        {isPostingNote ? 'Sending...' : 'Send'}
                      </button>
                    </div>

                    {!notesAvailable && (
                      <p className="text-xs" style={{ color: 'var(--portal-text-muted)' }}>
                        Notes are not turned on in this environment yet.
                      </p>
                    )}
                  </form>
                )}

                {notesLoading && drawerNotes.length === 0 ? (
                  <div
                    className="p-6 text-center border text-xs"
                    style={{
                      backgroundColor: 'var(--portal-surface)',
                      borderColor: 'var(--portal-border)',
                      borderRadius: 'var(--portal-radius-md)',
                      color: 'var(--portal-text-muted)',
                    }}
                  >
                    Loading notes...
                  </div>
                ) : drawerNotes.length === 0 ? (
                  <div
                    className="p-6 text-center border text-xs"
                    style={{
                      backgroundColor: 'var(--portal-surface)',
                      borderColor: 'var(--portal-border)',
                      borderRadius: 'var(--portal-radius-md)',
                      color: 'var(--portal-text-muted)',
                    }}
                  >
                    No notes yet.
                  </div>
                ) : (
                  drawerNotes.map((note) => {
                    const kindStyle = getUserNoteBadgeStyle(note.kind);
                    const parsedDate = Date.parse(note.createdAt);
                    const dateLabel = Number.isFinite(parsedDate)
                      ? new Date(parsedDate).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })
                      : note.createdAt;

                    return (
                      <div
                        key={note.id}
                        className="p-4 border text-xs flex justify-between items-start gap-3"
                        style={{
                          backgroundColor: 'var(--portal-surface)',
                          borderColor: 'var(--portal-border)',
                          borderRadius: 'var(--portal-radius-md)',
                        }}
                      >
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className="px-2 py-0.5 text-[11px] font-medium border"
                              style={{
                                borderRadius: '9999px',
                                backgroundColor: kindStyle.backgroundColor,
                                color: kindStyle.color,
                                borderColor: kindStyle.borderColor,
                              }}
                            >
                              {getUserNoteKindLabel(note.kind)}
                            </span>
                            <span className="font-semibold" style={{ color: 'var(--portal-text)' }}>
                              {note.authorName}
                            </span>
                            <span className="text-[11px]" style={{ color: 'var(--portal-text-muted)' }}>
                              {dateLabel}
                            </span>
                            <span className="text-[11px]" style={{ color: 'var(--portal-text-muted)' }}>
                              {note.readAt ? 'Read' : 'Not read yet'}
                            </span>
                          </div>
                          <p
                            className="leading-relaxed whitespace-pre-wrap break-words"
                            style={{ color: 'var(--portal-text-secondary)' }}
                          >
                            {note.body}
                          </p>
                        </div>
                        {isManagement && (
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm('Delete this note?')) {
                                void deleteUserNote(user.id, note.id);
                              }
                            }}
                            className="p-1 cursor-pointer shrink-0"
                            style={{ color: 'var(--portal-text-muted)' }}
                            title="Delete note"
                            aria-label="Delete note"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}

          </div>
        </motion.div>

        {/* Status Transition Modal */}
        <PortalModal
          open={showStatusModal}
          onClose={() => setShowStatusModal(false)}
          labelledBy="drawer-status-modal-title"
          maxWidthClassName="max-w-md"
          panelClassName="p-6 space-y-4"
        >
          <h3 id="drawer-status-modal-title" className="font-bold text-lg text-[var(--text-heading)]">Transition User Status</h3>
              <p className="text-xs text-[var(--text-body)]">
                Updating status to <strong>{newStatus.toUpperCase()}</strong> requires a recorded justification for the audit trail.
              </p>

              <div>
                <label className="block text-xs font-bold text-[var(--text-muted)] mb-1">New Status</label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value as UserStatus)}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[var(--text-heading)] text-xs"
                >
                  <option value="active">Active & Available</option>
                  <option value="on_leave">On Leave</option>
                  <option value="suspended">Suspended (Record Preserved)</option>
                  <option value="pending_onboarding">Pending Onboarding</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--text-muted)] mb-1">Audit Reason *</label>
                <textarea
                  required
                  rows={3}
                  value={statusReason}
                  onChange={(e) => setStatusReason(e.target.value)}
                  placeholder="e.g. Approved 2-week leave for university exams."
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[var(--text-heading)] text-xs"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowStatusModal(false)}
                  className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-xs text-[var(--text-body)]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleStatusSubmit}
                  className="px-5 py-2 rounded-xl bg-[var(--brand-teal)] text-white font-bold text-xs"
                >
                  Confirm Transition
                </button>
              </div>
        </PortalModal>

        {/* Role / Squad Promotion Confirmation Dialog */}
        <PortalModal
          open={showRoleConfirm}
          onClose={() => setShowRoleConfirm(false)}
          labelledBy="drawer-role-modal-title"
          maxWidthClassName="max-w-md"
          panelClassName="p-6 space-y-4"
        >
          <h3 id="drawer-role-modal-title" className="font-bold text-lg text-[var(--text-heading)]">Reassign Role & Squad</h3>
              <p className="text-xs text-[var(--text-body)] leading-relaxed">
                Promoting or reassigning talent alters their default project management cut and squad reporting hierarchy.
              </p>

              <div>
                <label className="block text-xs font-bold text-[var(--text-muted)] mb-1">Target Role</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as UserRole)}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[var(--text-heading)] text-xs"
                >
                  <option value="freelancer">Freelancer / Specialist</option>
                  <option value="intern">Intern Specialist</option>
                  <option value="group_leader">Group Leader</option>
                  <option value="management">Management Core</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--text-muted)] mb-1">Target Squad</label>
                <select
                  value={newGroupId}
                  onChange={(e) => setNewGroupId(e.target.value as GroupId)}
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
                  type="button"
                  onClick={() => setShowRoleConfirm(false)}
                  className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-xs text-[var(--text-body)]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleRoleSquadConfirm}
                  className="px-5 py-2 rounded-xl bg-[var(--brand-teal)] text-white font-bold text-xs"
                >
                  Apply Role & Squad
                </button>
              </div>
        </PortalModal>

      </div>
    </AnimatePresence>
  );
};
