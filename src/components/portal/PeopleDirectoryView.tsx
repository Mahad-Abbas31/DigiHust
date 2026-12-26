import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  X,
  Pin,
  MoreHorizontal,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { User as UserType, UserRoleTier, GroupId, Certificate } from '../../types';
import { PERMISSIONS } from '../../lib/permissions';
import { validateMemberEmail } from '../../lib/memberEmail';
import { BulkImportModal } from './BulkImportModal';
import { RoleManagementModal } from './RoleManagementModal';
import { CertificatePrintView } from '../ui/CertificatePrintView';
import {
  generateBuiltInCertificatePdf,
  stampCustomPdfTemplate,
  downloadPdfFile,
} from '../../lib/pdfTemplateEngine';
import {
  PageHeader,
  PortalModal,
  IdCell,
  StatusText,
  EmptyState,
  HIERARCHY_TIER_LABELS,
  getHierarchyBucket,
  getUserStatusDisplay,
  sortUsersByHierarchy,
} from './ui';

import { realtimeSync } from '../../lib/realtimeSync';

export const PeopleDirectoryView: React.FC = () => {
  const { 
    users, groups, currentTier, currentUser, sendBatchCredentials, 
    auditLogs, createUserAccount, resetUserPasswordByCeo, toggleUserAccountStatus,
    certificateTemplates, generateMemberCertificate, showToast, siteContent, updatePinnedMembers
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSquad, setSelectedSquad] = useState<string>('all');
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [credentialModalOpen, setCredentialModalOpen] = useState(false);
  const [createAccountModalOpen, setCreateAccountModalOpen] = useState(false);
  const [resetPwdUser, setResetPwdUser] = useState<UserType | null>(null);
  const [newPlainPwd, setNewPlainPwd] = useState('');
  const [selectedUserForRole, setSelectedUserForRole] = useState<UserType | null>(null);
  const [dispatchResult, setDispatchResult] = useState<{ count: number; memberNames: string[] } | null>(null);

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

  const togglePinUser = (userId: string) => {
    const isPinned = pinnedIds.includes(userId);
    const updated = isPinned ? pinnedIds.filter((id) => id !== userId) : [...pinnedIds, userId];
    updatePinnedMembers(updated);
    realtimeSync.broadcast('PINNED_UPDATED', updated);
    showToast(isPinned ? 'Member unpinned.' : 'Member pinned to top.', 'info');
  };

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const gridContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (gridContainerRef.current && !gridContainerRef.current.contains(e.target as Node)) {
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

  // Helper to check CEO (strictly real role/tier)
  const isCeoOrFounder = (u: UserType) => {
    return u.isCeoMaster === true || u.roleTier === 'ceo';
  };

  // Certificate Generator Modal States
  const [certModalUser, setCertModalUser] = useState<UserType | null>(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [customRoleTitle, setCustomRoleTitle] = useState('');
  const [customDuration, setCustomDuration] = useState('');
  const [customClient, setCustomClient] = useState('DigiHust Engineering Squad Core');
  const [generatedCertPreview, setGeneratedCertPreview] = useState<Certificate | null>(null);

  // New Account Draft
  const [newAccName, setNewAccName] = useState('');
  const [newAccEmail, setNewAccEmail] = useState('');
  const [newAccRoleTier, setNewAccRoleTier] = useState<UserRoleTier>('member');
  const [newAccSquad, setNewAccSquad] = useState<GroupId>('tech');
  const [newAccTitle, setNewAccTitle] = useState('');
  const [isCreatingAccount, setIsCreatingAccount] = useState(false);
  const [isResettingPwd, setIsResettingPwd] = useState(false);
  const [createFeedback, setCreateFeedback] = useState<{ success?: boolean; message?: string } | null>(null);

  if (!currentUser) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center">
        <p className="text-xs text-[var(--text-muted)]">Loading directory...</p>
      </div>
    );
  }

  const visibleUsers = (users || []).filter((u) => {
    if (!u) return false;
    if (currentTier === 'ceo' || currentTier === 'manager') return true;
    if (currentTier === 'group_leader') return u.groupId === currentUser?.groupId;
    return u.id === currentUser?.id;
  });

  const query = (searchQuery || '').toLowerCase().trim();

  const filteredUsers = sortUsersByHierarchy(
    visibleUsers.filter((u) => {
      if (!u) return false;
      const name = (u.name || '').toLowerCase();
      const email = (u.email || '').toLowerCase();
      const memberId = (u.memberId || '').toLowerCase();
      const title = (u.title || '').toLowerCase();
      const matchesSearch =
        !query ||
        name.includes(query) ||
        email.includes(query) ||
        memberId.includes(query) ||
        title.includes(query);
      const matchesSquad = selectedSquad === 'all' || u.groupId === selectedSquad;
      return matchesSearch && matchesSquad;
    }),
    pinnedIds
  );

  const handleOpenCertModal = (user: UserType) => {
    setCertModalUser(user);
    const defaultTpl = certificateTemplates?.[0];
    setSelectedTemplateId(defaultTpl ? defaultTpl.id : 'tpl-offer');
    setCustomRoleTitle(user.title || 'Specialist');
    setCustomDuration(defaultTpl?.defaultDuration || '45 Days (Remote)');
    setCustomClient('DigiHust Engineering Squad Core');
  };

  const handleGenerateCertificateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!certModalUser) return;

    try {
      const tpl = certificateTemplates?.find(t => t.id === selectedTemplateId) || certificateTemplates?.[0];
      const cert = generateMemberCertificate(certModalUser.id, tpl?.id || 'tpl-offer', {
        roleTitle: customRoleTitle || certModalUser.title || 'Specialist',
        durationText: customDuration || '45 Days (Remote)',
        clientName: customClient || 'DigiHust Engineering Squad Core',
        documentTitle: tpl?.documentTitle || tpl?.name || 'Internship Offer Letter'
      });

      setCertModalUser(null);
      setGeneratedCertPreview(cert);
    } catch (err) {
      console.error('Failed to generate certificate:', err);
      alert('Failed to generate certificate document. Please try again.');
    }
  };

  const handleCreateAccountSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCreatingAccount) return;
    if (!newAccName.trim()) {
      setCreateFeedback({ success: false, message: 'Member full name is required.' });
      return;
    }
    const emailCheck = validateMemberEmail(newAccEmail);
    if (!emailCheck.valid) {
      setCreateFeedback({ success: false, message: emailCheck.error || 'Please enter a valid email address.' });
      return;
    }

    const mappedRole = (newAccRoleTier === 'ceo' || newAccRoleTier === 'manager')
      ? 'management'
      : (newAccRoleTier === 'group_leader' ? 'group_leader' : (newAccRoleTier === 'intern' ? 'intern' : 'freelancer'));

    setIsCreatingAccount(true);
    setCreateFeedback(null);
    try {
      const res = await createUserAccount({
        name: newAccName.trim(),
        email: emailCheck.email,
        role: mappedRole,
        roleTier: newAccRoleTier,
        groupId: newAccSquad,
        title: newAccTitle.trim() || 'Specialist',
        avatarUrl: '',
        specialties: ['Digital Services'],
        status: 'active',
        joinYear: new Date().getFullYear(),
        joinedAt: new Date().toISOString().split('T')[0]
      });

      if (res.success && res.newUser) {
        setCreateFeedback({
          success: true,
          message: `Invitation sent to ${res.newUser.email}! Member ID: ${res.newUser.memberId}`
        });
        setTimeout(() => {
          setCreateAccountModalOpen(false);
          setNewAccName('');
          setNewAccEmail('');
          setNewAccTitle('');
          setCreateFeedback(null);
        }, 1500);
      } else {
        setCreateFeedback({ success: false, message: res.error || 'Failed to invite member.' });
      }
    } finally {
      setIsCreatingAccount(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetPwdUser || isResettingPwd) return;

    setIsResettingPwd(true);
    try {
      const res = await resetUserPasswordByCeo(resetPwdUser.id);
      if (res.success) {
        showToast(
          `Password recovery email sent to ${resetPwdUser.email} (${resetPwdUser.memberId}).`,
          'success',
          'Recovery Link Sent'
        );
        setResetPwdUser(null);
        setNewPlainPwd('');
      } else {
        showToast(res.error || 'Failed to send recovery email.', 'error', 'Reset Failed');
      }
    } finally {
      setIsResettingPwd(false);
    }
  };

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://digihust.com';

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <PageHeader
          title={currentTier === 'group_leader' ? 'Squad Roster' : 'People Directory'}
          description={
            currentTier === 'group_leader'
              ? 'Manage your active squad members, capacity, and assignments.'
              : 'Manage permanent DGH identities, password access, roles, and certificates.'
          }
          className="flex-1 border-b-0 pb-0"
        />

        {/* Action Buttons (CEO & Manager only) */}
        {PERMISSIONS.canSendCredentials(currentTier) && (
          <div className="flex flex-wrap items-center gap-2">
            {PERMISSIONS.canCreateUserAccount(currentTier) && (
              <button
                type="button"
                onClick={() => setCreateAccountModalOpen(true)}
                className="px-3.5 py-2 text-xs font-medium cursor-pointer"
                style={{
                  borderRadius: 'var(--portal-radius-sm)',
                  backgroundColor: 'var(--portal-accent)',
                  color: 'var(--portal-accent-contrast)',
                }}
              >
                Create Staff Account
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsImportOpen(true)}
              className="px-3.5 py-2 border text-xs font-medium cursor-pointer"
              style={{
                borderRadius: 'var(--portal-radius-sm)',
                backgroundColor: 'var(--portal-surface)',
                borderColor: 'var(--portal-border)',
                color: 'var(--portal-text)',
              }}
            >
              Import Excel
            </button>
          </div>
        )}
      </div>

      {/* Filter Bar */}
      <div
        className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3.5 border"
        style={{
          backgroundColor: 'var(--p-surface)',
          borderColor: 'var(--p-border)',
          borderRadius: 'var(--p-radius-md)',
          boxShadow: 'var(--p-shadow-sm)',
        }}
      >
        <div className="relative w-full sm:w-80">
          <Search
            className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--p-text-3)' }}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search name, DGH ID, title..."
            className="w-full border pl-9 pr-3 py-1.5 text-xs focus:outline-none"
            style={{
              backgroundColor: 'var(--p-input-bg)',
              borderColor: 'var(--p-border-strong)',
              borderRadius: 'var(--p-radius-sm)',
              color: 'var(--p-text)',
            }}
          />
        </div>

        {currentTier !== 'group_leader' && (
          <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setSelectedSquad('all')}
              className="px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors"
              style={{
                borderRadius: 'var(--p-radius-sm)',
                backgroundColor: selectedSquad === 'all' ? 'var(--p-accent-soft)' : 'transparent',
                color: selectedSquad === 'all' ? 'var(--p-accent-text)' : 'var(--p-text-2)',
              }}
            >
              All Squads ({visibleUsers.length})
            </button>
            {groups.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setSelectedSquad(g.id)}
                className="px-2.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap transition-colors"
                style={{
                  borderRadius: 'var(--p-radius-sm)',
                  backgroundColor: selectedSquad === g.id ? 'var(--p-accent-soft)' : 'transparent',
                  color: selectedSquad === g.id ? 'var(--p-accent-text)' : 'var(--p-text-2)',
                }}
              >
                {g.name.split('&')[0]}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* People Cards Grouped by Role Section */}
      <div ref={gridContainerRef} className="space-y-6">
        {filteredUsers.length === 0 ? (
          <EmptyState
            title="No matching members"
            description="Try adjusting your search or squad filter."
          />
        ) : (
          HIERARCHY_TIER_LABELS.map((sectionLabel, bucketIdx) => {
            const sectionUsers = filteredUsers.filter((u) => getHierarchyBucket(u) === bucketIdx);
            if (sectionUsers.length === 0) return null;

            return (
              <section key={sectionLabel} className="space-y-3">
                <div
                  className="flex items-center justify-between px-3 py-2 border text-[13px] font-semibold"
                  style={{
                    backgroundColor: 'var(--p-section-bg)',
                    borderColor: 'var(--p-border-strong)',
                    borderRadius: 'var(--p-radius-sm)',
                    color: 'var(--p-text)',
                  }}
                >
                  <span>
                    {sectionLabel}
                    <span className="ml-2 font-normal text-xs" style={{ color: 'var(--p-text-3)' }}>
                      {sectionUsers.length}
                    </span>
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {sectionUsers.map((u) => {
                    const squadObj = groups.find((g) => g.id === u.groupId);
                    const isSuspended = u.status === 'suspended';
                    const isPinned = pinnedIds.includes(u.id);
                    const canPin = (currentTier === 'ceo' || currentTier === 'manager') && !isCeoOrFounder(u);
                    const canAdminMenu = PERMISSIONS.isCeoMaster(currentUser);
                    const menuOpen = openMenuId === u.id;

                    return (
                      <div
                        key={u.id}
                        className={`p-4 border flex flex-col gap-3 dh-portal-card-hover ${
                          menuOpen ? 'relative z-20' : ''
                        }`}
                        style={{
                          backgroundColor: 'var(--p-surface)',
                          borderColor: 'var(--p-border)',
                          borderRadius: 'var(--p-radius-md)',
                          boxShadow: 'var(--p-shadow-sm)',
                          opacity: isSuspended ? 0.78 : 1,
                        }}
                      >
                        {/* Top: Avatar | Name + Top-right Pin Icon & "..." Menu */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-3 min-w-0 flex-1">
                            <img
                              src={u.avatarUrl}
                              alt={u.name}
                              className="w-10 h-10 rounded-full object-cover border shrink-0"
                              style={{ borderColor: 'var(--p-border)' }}
                            />
                            <h3
                              className="dh-name-wrap font-semibold text-sm flex-1 pt-0.5"
                              style={{ color: 'var(--p-text)' }}
                              title={u.name}
                            >
                              {u.name}
                            </h3>
                          </div>

                          <div className="flex items-center gap-0.5 shrink-0">
                            {canPin && (
                              <button
                                type="button"
                                onClick={() => togglePinUser(u.id)}
                                aria-label={isPinned ? 'Unpin' : 'Pin'}
                                title={isPinned ? 'Unpin' : 'Pin'}
                                className="w-7 h-7 flex items-center justify-center bg-transparent border-0 cursor-pointer"
                                style={{
                                  color: isPinned ? 'var(--p-accent)' : 'var(--p-text-3)',
                                }}
                              >
                                <Pin
                                  className={`w-4 h-4 ${isPinned ? 'fill-current' : ''}`}
                                  aria-hidden="true"
                                />
                              </button>
                            )}

                            {canAdminMenu && (
                              <div className="relative">
                                <button
                                  type="button"
                                  aria-label={`Actions for ${u.name}`}
                                  aria-expanded={menuOpen}
                                  onClick={() => setOpenMenuId(menuOpen ? null : u.id)}
                                  className="w-7 h-7 flex items-center justify-center bg-transparent border-0 cursor-pointer"
                                  style={{ color: 'var(--p-text-3)' }}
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
                                        setSelectedUserForRole(u);
                                      }}
                                      className="w-full text-left px-3 py-1.5 text-xs font-medium hover:bg-[var(--p-row-hover)] cursor-pointer"
                                      style={{ color: 'var(--p-text)' }}
                                    >
                                      Role
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenMenuId(null);
                                        setResetPwdUser(u);
                                      }}
                                      className="w-full text-left px-3 py-1.5 text-xs font-medium hover:bg-[var(--p-row-hover)] cursor-pointer"
                                      style={{ color: 'var(--p-text)' }}
                                    >
                                      Reset Password
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenMenuId(null);
                                        toggleUserAccountStatus(u.id, 'CEO Discretion');
                                      }}
                                      className="w-full text-left px-3 py-1.5 text-xs font-medium hover:bg-[var(--p-row-hover)] cursor-pointer"
                                      style={{
                                        color: isSuspended
                                          ? 'var(--p-status-active)'
                                          : 'var(--p-status-danger)',
                                      }}
                                    >
                                      {isSuspended ? 'Activate' : 'Suspend'}
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* ID + Status */}
                        <div className="flex items-center gap-3">
                          <IdCell value={u.memberId || 'DGH2600000'} />
                          <StatusText {...getUserStatusDisplay(u.status)} />
                        </div>

                        {/* Title + Squad */}
                        <div className="space-y-1 text-xs">
                          <p className="dh-clamp-2" style={{ color: 'var(--p-text-2)' }} title={u.title}>
                            {u.title || '—'}
                          </p>
                          <p className="dh-clamp-2" style={{ color: 'var(--p-text-3)' }}>
                            Squad: {squadObj?.name || 'Executive'}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })
        )}
      </div>

      {/* ── 1-CLICK GENERATE CERTIFICATE MODAL ── */}
      <PortalModal
        open={!!certModalUser}
        onClose={() => setCertModalUser(null)}
        labelledBy="people-gen-cert-modal-title"
        maxWidthClassName="max-w-lg"
        panelClassName="p-6 sm:p-8 max-h-[90vh] overflow-y-auto"
      >
        {certModalUser && (
          <form onSubmit={handleGenerateCertificateSubmit} className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
              <h3 id="people-gen-cert-modal-title" className="font-bold text-base text-[var(--text-heading)]">
                Generate Certificate for {certModalUser.name}
              </h3>
              <button type="button" onClick={() => setCertModalUser(null)} aria-label="Close"><X className="w-5 h-5" /></button>
            </div>

            <div className="p-3.5 rounded-2xl bg-[var(--bg-page)] border border-[var(--border-subtle)] flex items-center space-x-3">
              <img src={certModalUser.avatarUrl} alt={certModalUser.name} className="w-10 h-10 rounded-full object-cover" />
              <div>
                <p className="font-bold text-xs text-[var(--text-heading)]">{certModalUser.name}</p>
                <p className="text-[11px] font-mono text-[var(--brand-teal)]">{certModalUser.memberId}</p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-[var(--text-muted)] mb-1">Select Certificate Template</label>
              <select
                required
                value={selectedTemplateId}
                onChange={(e) => {
                  setSelectedTemplateId(e.target.value);
                  const tpl = certificateTemplates.find(t => t.id === e.target.value);
                  if (tpl?.defaultDuration) setCustomDuration(tpl.defaultDuration);
                }}
                className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl px-3.5 py-2.5 text-xs text-[var(--text-heading)] font-semibold"
              >
                {certificateTemplates.map(t => (
                  <option key={t.id} value={t.id}>{t.name} ({t.documentTitle})</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase text-[var(--text-muted)] mb-1">Designation / Role Title</label>
                <input
                  type="text"
                  required
                  value={customRoleTitle}
                  onChange={(e) => setCustomRoleTitle(e.target.value)}
                  className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-heading)]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[var(--text-muted)] mb-1">Duration Tag</label>
                <input
                  type="text"
                  value={customDuration}
                  onChange={(e) => setCustomDuration(e.target.value)}
                  placeholder="e.g. 45 Days (Remote)"
                  className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-heading)]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-[var(--text-muted)] mb-1">Squad / Scope Reference</label>
              <input
                type="text"
                value={customClient}
                onChange={(e) => setCustomClient(e.target.value)}
                className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-heading)]"
              />
            </div>

            <div className="flex justify-end space-x-2 pt-3 border-t border-[var(--border-subtle)]">
              <button type="button" onClick={() => setCertModalUser(null)} className="px-4 py-2 rounded-xl text-xs font-semibold text-[var(--text-muted)]">Cancel</button>
              <button type="submit" className="px-5 py-2.5 rounded-xl bg-[var(--brand-teal)] text-white text-xs font-bold shadow-md">Generate & Open Preview</button>
            </div>
          </form>
        )}
      </PortalModal>

      {/* ── GENERATED CERTIFICATE PREVIEW MODAL ── */}
      <PortalModal
        open={!!generatedCertPreview}
        onClose={() => setGeneratedCertPreview(null)}
        labelledBy="people-cert-preview-modal-title"
        maxWidthClassName="max-w-4xl"
        panelClassName="p-6 sm:p-8 space-y-6 max-h-[92vh] overflow-y-auto"
      >
        {generatedCertPreview && (
          <>
            <div className="flex items-center justify-between pb-4 border-b border-[var(--border-subtle)] print:hidden">
              <h3 id="people-cert-preview-modal-title" className="font-bold text-lg text-[var(--text-heading)]">
                Generated Document: {generatedCertPreview.memberName}
              </h3>
              <div className="flex items-center space-x-2">
                <button
                  onClick={async () => {
                    if (!generatedCertPreview) return;
                    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://digihust.com';
                    const verifyUrl = `${origin}/verify/${generatedCertPreview.id}`;
                    const matchingTpl = certificateTemplates.find(t => t.id === generatedCertPreview.templateId);
                    const pdfConfig = generatedCertPreview.pdfConfig || matchingTpl?.pdfConfig;

                    let pdfBytes: Uint8Array;
                    if (pdfConfig?.backgroundPdfBase64) {
                      pdfBytes = await stampCustomPdfTemplate(pdfConfig.backgroundPdfBase64, generatedCertPreview, verifyUrl, pdfConfig);
                    } else {
                      pdfBytes = await generateBuiltInCertificatePdf(generatedCertPreview, verifyUrl);
                    }
                    const safeName = `${generatedCertPreview.memberName.replace(/\s+/g, '_')}_${(generatedCertPreview.documentTitle || generatedCertPreview.type).replace(/\s+/g, '_')}`;
                    downloadPdfFile(pdfBytes, safeName);
                  }}
                  className="px-4 py-2 rounded-xl bg-[var(--brand-teal)] text-white text-xs font-bold shadow-md cursor-pointer hover:bg-[var(--brand-teal-hover)]"
                >
                  Download Stamped PDF
                </button>
                <button
                  onClick={() => window.print()}
                  className="px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] text-[var(--text-heading)] text-xs font-bold shadow-sm cursor-pointer hover:bg-[var(--bg-subtle)]"
                >
                  Print
                </button>
                <button
                  type="button"
                  onClick={() => setGeneratedCertPreview(null)}
                  aria-label="Close"
                  className="p-2 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-heading)]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Letterhead Render */}
            <div className="flex justify-center bg-[var(--p-surface-subtle)] p-4 sm:p-6 rounded-2xl overflow-x-auto">
              <CertificatePrintView 
                certificate={generatedCertPreview} 
                verificationUrl={generatedCertPreview?.id ? `${origin}/verify/${generatedCertPreview.id}` : undefined} 
              />
            </div>
          </>
        )}
      </PortalModal>

      {/* Create Account Modal (CEO Authority) */}
      <PortalModal
        open={createAccountModalOpen}
        onClose={() => setCreateAccountModalOpen(false)}
        labelledBy="people-create-account-modal-title"
        maxWidthClassName="max-w-md"
        panelClassName="p-6 sm:p-8"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)] mb-4">
          <h3 id="people-create-account-modal-title" className="font-bold text-base text-[var(--text-heading)]">Create New Staff Account</h3>
          <button type="button" onClick={() => setCreateAccountModalOpen(false)} aria-label="Close"><X className="w-5 h-5" /></button>
        </div>

            {createFeedback && (
              <div
                className="mb-4 p-3 border text-xs font-medium"
                style={{
                  borderRadius: 'var(--p-radius-sm)',
                  borderColor: 'var(--p-border)',
                  color: createFeedback.success ? 'var(--p-status-active)' : 'var(--p-status-danger)',
                }}
              >
                <span>{createFeedback.message}</span>
              </div>
            )}

            <form onSubmit={handleCreateAccountSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold uppercase text-[var(--text-muted)] mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={newAccName}
                  onChange={(e) => setNewAccName(e.target.value)}
                  className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl px-3.5 py-2 text-xs text-[var(--text-heading)]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[var(--text-muted)] mb-1">Work Email *</label>
                <input
                  type="email"
                  required
                  value={newAccEmail}
                  onChange={(e) => setNewAccEmail(e.target.value)}
                  placeholder="member@domain.com"
                  className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl px-3.5 py-2 text-xs text-[var(--text-heading)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-[var(--text-muted)] mb-1">Role Tier</label>
                  <select
                    value={newAccRoleTier}
                    onChange={(e) => setNewAccRoleTier(e.target.value as UserRoleTier)}
                    className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-heading)]"
                  >
                    <option value="member">Member Specialist</option>
                    <option value="intern">Intern Specialist</option>
                    <option value="group_leader">Squad Lead</option>
                    <option value="manager">Operations Manager</option>
                    <option value="ceo">CEO / Executive</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-[var(--text-muted)] mb-1">Squad</label>
                  <select
                    value={newAccSquad}
                    onChange={(e) => setNewAccSquad(e.target.value as GroupId)}
                    className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-heading)]"
                  >
                    {groups.map(g => (
                      <option key={g.id} value={g.id}>{g.name.split('&')[0]}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[var(--text-muted)] mb-1">Professional Title</label>
                <input
                  type="text"
                  placeholder="e.g. Senior Frontend Architect"
                  value={newAccTitle}
                  onChange={(e) => setNewAccTitle(e.target.value)}
                  className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl px-3.5 py-2 text-xs text-[var(--text-heading)]"
                />
              </div>

              <p className="text-[11px] text-[var(--text-muted)] leading-relaxed rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] px-3 py-2">
                An email invitation link will be sent to this address so the member can verify their email and set their own password.
              </p>

              <div className="flex justify-end space-x-2 pt-3 border-t border-[var(--border-subtle)]">
                <button type="button" onClick={() => setCreateAccountModalOpen(false)} className="px-4 py-2 rounded-xl text-xs font-semibold text-[var(--text-muted)]">Cancel</button>
                <button type="submit" disabled={isCreatingAccount} className="px-5 py-2 rounded-xl bg-[var(--brand-teal)] text-white text-xs font-bold disabled:opacity-50">
                  {isCreatingAccount ? 'Sending Invite...' : 'Invite Member'}
                </button>
              </div>
            </form>
      </PortalModal>

      {/* Send Recovery Link Modal (CEO Authority) */}
      <PortalModal
        open={!!resetPwdUser}
        onClose={() => setResetPwdUser(null)}
        labelledBy="people-reset-pwd-modal-title"
        maxWidthClassName="max-w-md"
        panelClassName="p-6 sm:p-8"
      >
        {resetPwdUser && (
          <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
              <h3 id="people-reset-pwd-modal-title" className="font-bold text-base text-[var(--text-heading)]">Send Password Recovery Link</h3>
              <button type="button" onClick={() => setResetPwdUser(null)} aria-label="Close"><X className="w-5 h-5" /></button>
            </div>
            <p className="text-xs text-[var(--text-body)] leading-relaxed">
              Send a one-time password recovery email to <strong className="text-[var(--text-heading)]">{resetPwdUser.name}</strong> (<span className="font-mono text-[var(--brand-teal)]">{resetPwdUser.memberId}</span>) at <span className="font-mono">{resetPwdUser.email}</span>?
            </p>
            <div className="flex justify-end space-x-2 pt-2 border-t border-[var(--border-subtle)]">
              <button type="button" onClick={() => setResetPwdUser(null)} className="px-4 py-2 rounded-xl text-xs font-semibold text-[var(--text-muted)]">Cancel</button>
              <button type="submit" disabled={isResettingPwd} className="px-5 py-2 rounded-xl bg-[var(--brand-teal)] text-white text-xs font-bold disabled:opacity-50">
                {isResettingPwd ? 'Sending...' : 'Send Reset Email'}
              </button>
            </div>
          </form>
        )}
      </PortalModal>

      {/* Role Distribution Modal (CEO Authority) */}
      {selectedUserForRole && (
        <RoleManagementModal
          user={selectedUserForRole}
          onClose={() => setSelectedUserForRole(null)}
        />
      )}

      {/* Bulk Import Modal */}
      {isImportOpen && (
        <BulkImportModal onClose={() => setIsImportOpen(false)} />
      )}

    </div>
  );
};
